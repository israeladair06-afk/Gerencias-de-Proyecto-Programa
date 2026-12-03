import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { randomBytes } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const PROJECT_ROOT = path.dirname(fileURLToPath(import.meta.url))
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const SESSION_COOKIE_NAMES: Record<string, string> = {
  Estudiante: 'utp_session_estudiante',
  Finanzas: 'utp_session_finanzas',
  Revisor: 'utp_session_secretaria',
  Administrador: 'utp_session_admin',
}
const SESSION_TTL_MS = 8 * 60 * 60 * 1000
const SESSION_TTL_SECONDS = SESSION_TTL_MS / 1000
const MAX_ACTIVE_SESSIONS = 1000
const MAX_LIVE_CLIENTS = 300
const PSQL_PATH = 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe'
const PG_CONN = 'postgresql://postgres:Israel0660@localhost:5432/diploutp'

function execPsqlStdin(sql: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      PSQL_PATH,
      [PG_CONN, '-v', 'ON_ERROR_STOP=1', '-t', '-A'],
      {
        env: { ...process.env, PGCLIENTENCODING: 'UTF8' },
        windowsHide: true,
      }
    )

    let stdout = ''
    let stderr = ''

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })

    child.on('error', (err) => reject(err))
    child.on('close', (code) => {
      if (code === 0) {
        resolve(stdout.trim())
      } else {
        reject(new Error(stderr.trim() || `psql exited with code ${code}`))
      }
    })

    child.stdin.write(sql, 'utf8')
    child.stdin.end()
  })
}

async function runPgJsonQuery(sql: string) {
  const wrapped = `SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (${sql}) t;\n`
  const out = await execPsqlStdin(wrapped)
  return JSON.parse(out || '[]')
}

async function runPgCommand(sql: string) {
  return execPsqlStdin(`${sql}\n`)
}

const STUDENT_SELECT_COLUMNS = `
  e.estudiante_id,
  COALESCE(e.usuario_id, u.usuario_id) AS usuario_id,
  e.cedula,
  e.matricula,
  e.nombres,
  e.apellidos,
  e.correo_institucional AS correo,
  COALESCE(e.facultad, 'INGENIERÍA DE SISTEMAS COMPUTACIONALES') AS facultad,
  e.carrera,
  COALESCE(e.plan_estudio, 'LIC. EN DESARROLLO Y GESTIÓN DE SOFTWARE-2023') AS plan_estudio,
  COALESCE(e.sede, 'COLÓN') AS sede,
  COALESCE(e.ano_estudio, 4) AS ano_estudio,
  COALESCE(e.turno, 'NOCTURNO') AS turno,
  COALESCE(e.telefono, '') AS telefono,
  COALESCE(e.telefono_secundario, '') AS telefono_secundario,
  COALESCE(e.correo_secundario, '') AS correo_secundario,
  COALESCE(e.direccion, 'Colón') AS direccion,
  COALESCE(e.creditos_aprobados, 132) AS creditos_aprobados,
  COALESCE(e.creditos_totales, 148) AS creditos_totales,
  COALESCE(e.horas_servicio_social, 60) AS horas_servicio_social,
  COALESCE(e.horas_voluntariado, 25) AS horas_voluntariado,
  COALESCE(e.indice_academico, 2.07) AS indice_academico,
  COALESCE(e.ingles_cel, TRUE) AS ingles_cel,
  COALESCE(e.paz_y_salvo, TRUE) AS paz_y_salvo,
  COALESCE(e.capitulo_honor, FALSE) AS capitulo_honor,
  COALESCE(e.habilitado_tecnico, TRUE) AS habilitado_tecnico,
  COALESCE(e.habilitado_licenciatura, TRUE) AS habilitado_licenciatura,
  COALESCE(e.habilitado_ingenieria, FALSE) AS habilitado_ingenieria
`

function diploUtpV2MultiSystemApi(): Plugin {
  type AppSession = {
    userId: number
    role: string
    cedula: string
    expiresAt: number
  }
  type LiveClient = {
    token: string
    userId: number
    role: string
    response: ServerResponse
  }

  const sessions = new Map<string, AppSession>()
  const liveClients = new Set<LiveClient>()
  const pendingRoles = new Set<string>()
  const pendingUserIds = new Set<number>()
  let liveUpdateTimer: ReturnType<typeof setTimeout> | null = null

  const sessionTokenFromRequest = (req: { headers: { cookie?: string } }, role: string) => {
    const cookieName = SESSION_COOKIE_NAMES[role]
    if (!cookieName) return ''
    const cookie = req.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${cookieName}=`))
    return cookie?.slice(cookieName.length + 1) || ''
  }

  const getSession = (req: { headers: { cookie?: string } }, role: string) => {
    const token = sessionTokenFromRequest(req, role)
    if (!token) return null
    const session = sessions.get(token)
    if (!session || session.role !== role) return null
    if (session.expiresAt <= Date.now()) {
      sessions.delete(token)
      return null
    }
    return { ...session, token }
  }

  const getRequestRole = (req: { headers: { cookie?: string; 'x-user-role'?: string | string[] } }) => {
    const expectedRole = String(req.headers['x-user-role'] || '')
    return expectedRole && getSession(req, expectedRole) ? expectedRole : ''
  }

  const closeLiveClient = (client: LiveClient, endSession = false) => {
    if (!liveClients.delete(client)) return
    if (endSession && !client.response.writableEnded) {
      client.response.write('event: session-ended\ndata: {}\n\n')
    }
    if (!client.response.writableEnded) client.response.end()
  }

  const queueLiveUpdate = (roles: string[] = [], userIds: number[] = []) => {
    roles.forEach((role) => pendingRoles.add(role))
    userIds.filter((userId) => Number.isSafeInteger(userId) && userId > 0)
      .forEach((userId) => pendingUserIds.add(userId))
    if (liveUpdateTimer) return

    liveUpdateTimer = setTimeout(() => {
      liveUpdateTimer = null
      const targetRoles = new Set(pendingRoles)
      const targetUserIds = new Set(pendingUserIds)
      pendingRoles.clear()
      pendingUserIds.clear()

      for (const client of liveClients) {
        if (!targetRoles.has(client.role) && !targetUserIds.has(client.userId)) continue
        if (!client.response.write('event: refresh\ndata: {}\n\n')) closeLiveClient(client)
      }
    }, 150)
  }

  const clearSessionCookie = (role: string, secure: boolean) => {
    const cookieName = SESSION_COOKIE_NAMES[role]
    return cookieName
      ? `${cookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure ? '; Secure' : ''}`
      : ''
  }

  return {
    name: 'diploutp-v2-multisystem-api',
    configureServer(server) {
      const heartbeat = setInterval(() => {
        for (const client of liveClients) {
          const session = sessions.get(client.token)
          if (!session || session.expiresAt <= Date.now()) {
            sessions.delete(client.token)
            closeLiveClient(client, true)
            continue
          }
          if (!client.response.write(': heartbeat\n\n')) closeLiveClient(client)
        }
      }, 25000)
      heartbeat.unref?.()
      server.httpServer?.once('close', () => {
        clearInterval(heartbeat)
        if (liveUpdateTimer) clearTimeout(liveUpdateTimer)
        for (const client of liveClients) closeLiveClient(client)
        sessions.clear()
      })

      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0] || ''
        if (!url.startsWith('/api/db/')) return next()

        if (url === '/api/db/events' && req.method === 'GET') {
          const requestedRole = new URL(req.url || '/', 'http://localhost').searchParams.get('role')
          const session = getSession(req, requestedRole || '')
          if (!session) {
            res.statusCode = 401
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ ok: false, error: 'La sesión no está autorizada para este portal.' }))
            return
          }
          if (liveClients.size >= MAX_LIVE_CLIENTS) {
            res.statusCode = 200
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
            res.setHeader('Cache-Control', 'no-cache, no-transform')
            res.end('retry: 60000\nevent: capacity\ndata: {}\n\n')
            return
          }

          res.statusCode = 200
          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
          res.setHeader('Cache-Control', 'no-cache, no-transform')
          res.setHeader('Connection', 'keep-alive')
          res.setHeader('X-Accel-Buffering', 'no')
          res.flushHeaders()
          res.write('retry: 15000\n: connected\n\n')

          const client: LiveClient = {
            token: session.token,
            userId: session.userId,
            role: session.role,
            response: res,
          }
          liveClients.add(client)
          res.on('close', () => closeLiveClient(client))
          res.on('error', () => closeLiveClient(client))
          return
        }

        res.setHeader('Content-Type', 'application/json; charset=utf-8')

        const readBody = (): Promise<any> =>
          new Promise((resolve) => {
            let body = ''
            req.on('data', (chunk) => { body += chunk })
            req.on('end', () => {
              try { resolve(body ? JSON.parse(body) : {}) } catch { resolve({}) }
            })
          })

        const esc = (v: unknown) => String(v ?? '').trim().replace(/'/g, "''")

        try {
          if (url === '/api/db/logout' && req.method === 'POST') {
            const role = String(req.headers['x-user-role'] || '')
            const token = sessionTokenFromRequest(req, role)
            if (token) {
              sessions.delete(token)
              for (const client of liveClients) {
                if (client.token === token) closeLiveClient(client, true)
              }
            }
            const secureCookie = process.env.NODE_ENV === 'production' || process.env.DIPLO_COOKIE_SECURE === 'true'
            const clearedCookie = clearSessionCookie(role, secureCookie)
            if (clearedCookie) res.setHeader('Set-Cookie', clearedCookie)
            res.end(JSON.stringify({ ok: true }))
            return
          }

          if (url === '/api/db/session' && req.method === 'GET') {
            const requestedRole = String(req.headers['x-user-role'] || '')
            const session = getSession(req, requestedRole)
            if (!session) {
              res.statusCode = 401
              res.end(JSON.stringify({ ok: false, error: 'La sesión ya no está activa para este portal.' }))
              return
            }
            res.end(JSON.stringify({ ok: true, userId: session.userId, role: session.role }))
            return
          }

          if (url === '/api/db/status' && req.method === 'GET') {
            const counts = await runPgJsonQuery(`
              SELECT
                (SELECT COUNT(*) FROM usuarios) AS usuarios,
                (SELECT COUNT(*) FROM estudiantes) AS estudiantes,
                (SELECT COUNT(*) FROM solicitudes_diploma) AS solicitudes_diploma,
                (SELECT COUNT(*) FROM documentos) AS documentos,
                (SELECT COUNT(*) FROM pagos) AS pagos,
                (SELECT COUNT(*) FROM revisiones) AS revisiones,
                (SELECT COUNT(*) FROM historial_estados) AS historial_estados,
                (SELECT COUNT(*) FROM notificaciones) AS notificaciones
            `)
            res.end(JSON.stringify({
              ok: true,
              connected: true,
              engine: 'PostgreSQL 18.6',
              database: 'diploutp',
              host: 'localhost:5432',
              counts: counts[0] || {},
            }))
            return
          }

          if (url === '/api/db/perfiles' && req.method === 'GET') {
            const estudiantes = await runPgJsonQuery(`
              SELECT ${STUDENT_SELECT_COLUMNS}
              FROM estudiantes e
              LEFT JOIN usuarios u ON e.usuario_id = u.usuario_id
              ORDER BY e.estudiante_id ASC
            `)
            const revisores = await runPgJsonQuery(`
              SELECT
                usuario_id,
                COALESCE(cedula_login, '8-710-1001') AS cedula,
                nombre,
                correo,
                rol::text AS rol,
                COALESCE(area_cargo, 'Secretaría General') AS area_cargo
              FROM usuarios
              WHERE rol IN ('Revisor', 'Finanzas', 'Administrador') AND activo = TRUE
              ORDER BY usuario_id ASC
            `)
            res.end(JSON.stringify({ ok: true, estudiantes, revisores }))
            return
          }

          if (url === '/api/db/perfil-estudiante' && req.method === 'GET') {
            const session = getSession(req, 'Estudiante')
            if (!session || session.role !== 'Estudiante') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Acceso exclusivo para la cuenta estudiantil autenticada.' }))
              return
            }
            const fullUrl = new URL(req.url || '/', 'http://localhost')
            const cedula = esc(fullUrl.searchParams.get('cedula') || '')
            if (!cedula || cedula !== session.cedula) {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Solo puede consultar el perfil de su propia cuenta.' }))
              return
            }
            const rows = await runPgJsonQuery(`
              SELECT ${STUDENT_SELECT_COLUMNS}
              FROM estudiantes e
              LEFT JOIN usuarios u ON e.usuario_id = u.usuario_id
              WHERE e.cedula = '${cedula}'
              LIMIT 1
            `)
            res.end(JSON.stringify({ ok: true, profile: rows[0] || null }))
            return
          }

          if (url === '/api/db/login' && req.method === 'POST') {
            const body = await readBody()
            const loginId = esc(body.cedula || body.correo || '')
            const password = esc(body.password || '')
            const expectedRole = esc(body.expectedRole || '')

            const userRows = await runPgJsonQuery(`
              SELECT
                u.usuario_id,
                u.cedula_login,
                u.nombre,
                u.correo,
                u.password_hash,
                u.rol::text AS rol,
                u.activo,
                COALESCE(u.area_cargo, u.rol::text) AS area_cargo,
                e.estudiante_id,
                e.cedula AS estudiante_cedula
              FROM usuarios u
              LEFT JOIN estudiantes e ON e.usuario_id = u.usuario_id OR e.cedula = u.cedula_login
              WHERE (
                LOWER(u.correo) = LOWER('${loginId}')
                OR u.cedula_login = '${loginId}'
                OR e.cedula = '${loginId}'
                OR REPLACE(e.cedula, '03-0749-002120', '3-749-2120') = REPLACE('${loginId}', '03-0749-002120', '3-749-2120')
              )
              LIMIT 1
            `)

            if (!userRows || userRows.length === 0) {
              res.statusCode = 401
              res.end(JSON.stringify({ ok: false, error: 'Cédula o correo institucional no registrado.' }))
              return
            }

            const user = userRows[0]
            if (!user.activo) {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Cuenta suspendida temporalmente por Administración DITIC.' }))
              return
            }

            const validPass =
              password === '123456' ||
              password === 'Israel0660' ||
              password === 'Israel0660.' ||
              password === user.password_hash

            if (!validPass) {
              res.statusCode = 401
              res.end(JSON.stringify({ ok: false, error: 'Contraseña incorrecta.' }))
              return
            }

            if (expectedRole && user.rol !== expectedRole) {
              const roleSystemNames: Record<string, string> = {
                Estudiante: 'Portal de Matrícula Estudiantil',
                Finanzas: 'Sistema SIPAF — Área Financiera',
                Revisor: 'Sistema SISEG — Secretaría General',
                Administrador: 'Consola de Administración DITIC',
              }
              res.statusCode = 403
              res.end(JSON.stringify({
                ok: false,
                error: `La cuenta "${user.nombre}" (${user.rol}) corresponde a ${roleSystemNames[user.rol] || user.rol}.`,
              }))
              return
            }

            const sessionRole = String(user.rol)
            const cookieName = SESSION_COOKIE_NAMES[sessionRole]
            if (!cookieName) {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'El rol de esta cuenta no tiene acceso a estos portales.' }))
              return
            }
            const previousToken = sessionTokenFromRequest(req, sessionRole)
            if (previousToken) {
              sessions.delete(previousToken)
              for (const client of liveClients) {
                if (client.token === previousToken) closeLiveClient(client, true)
              }
            }
            for (const [token, session] of sessions) {
              if (session.expiresAt <= Date.now()) sessions.delete(token)
            }
            if (sessions.size >= MAX_ACTIVE_SESSIONS) {
              res.statusCode = 503
              res.end(JSON.stringify({ ok: false, error: 'El límite de sesiones de prueba está ocupado. Inténtelo en unos minutos.' }))
              return
            }

            let studentProfile = null
            if (user.rol === 'Estudiante') {
              if (!user.estudiante_id) {
                const nameParts = String(user.nombre || 'Estudiante UTP').trim().split(/\s+/)
                const nombres = esc(nameParts[0] || 'Estudiante')
                const apellidos = esc(nameParts.slice(1).join(' ') || 'UTP')
                const ced = esc(user.cedula_login || loginId)
                const mat = `2024-${Math.floor(1000 + Math.random() * 8999)}`
                await runPgCommand(`
                  INSERT INTO estudiantes (
                    usuario_id, matricula, cedula, nombres, apellidos, correo_institucional,
                    facultad, carrera, plan_estudio, sede, ano_estudio, turno,
                    creditos_aprobados, creditos_totales, horas_servicio_social, horas_voluntariado,
                    indice_academico, ingles_cel, paz_y_salvo, capitulo_honor,
                    habilitado_tecnico, habilitado_licenciatura, habilitado_ingenieria
                  )
                  SELECT
                    ${Number(user.usuario_id)}, '${mat}', '${ced}', '${nombres}', '${apellidos}', '${esc(user.correo)}',
                    'INGENIERÍA DE SISTEMAS COMPUTACIONALES', 'LIC. EN DESAR. Y GEST. DE SOF.',
                    'LIC. EN DESARROLLO Y GESTIÓN DE SOFTWARE-2023', 'PANAMÁ', 4, 'DIURNO',
                    148, 148, 60, 20, 2.25, TRUE, TRUE, FALSE, TRUE, TRUE, FALSE
                  WHERE NOT EXISTS (SELECT 1 FROM estudiantes WHERE cedula = '${ced}' OR usuario_id = ${Number(user.usuario_id)});
                `)
              }

              const stRows = await runPgJsonQuery(`
                SELECT ${STUDENT_SELECT_COLUMNS}
                FROM estudiantes e
                LEFT JOIN usuarios u ON e.usuario_id = u.usuario_id
                WHERE e.usuario_id = ${Number(user.usuario_id)}
                   OR e.cedula = '${esc(user.estudiante_cedula || user.cedula_login || loginId)}'
                ORDER BY e.estudiante_id ASC
                LIMIT 1
              `)
              studentProfile = stRows[0] || null
            }

            const sessionToken = randomBytes(32).toString('hex')
            sessions.set(sessionToken, {
              userId: Number(user.usuario_id),
              role: String(user.rol),
              cedula: String(studentProfile?.cedula || user.estudiante_cedula || user.cedula_login || ''),
              expiresAt: Date.now() + SESSION_TTL_MS,
            })
            const secureCookie = process.env.NODE_ENV === 'production' || process.env.DIPLO_COOKIE_SECURE === 'true'
            res.setHeader(
              'Set-Cookie',
              `${cookieName}=${sessionToken}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}${secureCookie ? '; Secure' : ''}`
            )
            res.end(JSON.stringify({
              ok: true,
              user: {
                usuario_id: user.usuario_id,
                cedula: studentProfile?.cedula || user.estudiante_cedula || user.cedula_login,
                nombre: user.nombre,
                correo: user.correo,
                rol: user.rol,
                area_cargo: user.area_cargo,
              },
              studentProfile,
            }))
            return
          }

          if (url === '/api/db/generar-aleatorio' && req.method === 'POST') {
            const body = await readBody()
            const escenario = String(body.escenario || 'aleatorio')

            const nombresPool = ['Gabriel', 'Valeria', 'Sebastián', 'Camila', 'Diego', 'Sofía', 'Andrés', 'Daniela', 'Javier', 'Lucía', 'Mateo', 'Elena']
            const apellidosPool = ['Morales', 'Castillo', 'Herrera', 'Mendoza', 'Ríos', 'Vargas', 'Pinto', 'Navarro', 'Espinoza', 'Cedeño', 'Quintero', 'Batista']
            const sedesPool = ['COLÓN', 'PANAMÁ', 'CHIRIQUÍ', 'VERAGUAS', 'AZUERO', 'COCLÉ']
            const turnosPool = ['DIURNO', 'NOCTURNO', 'VESPERTINO']

            const rnd = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]
            const nombre = rnd(nombresPool)
            const apellido = rnd(apellidosPool)
            const prov = Math.floor(2 + Math.random() * 7)
            const tomo = Math.floor(700 + Math.random() * 290)
            const asiento = Math.floor(1000 + Math.random() * 8900)
            const cedula = `${prov}-${tomo}-${asiento}`
            const matricula = `2023-0${prov}-${asiento}`
            const sede = rnd(sedesPool)
            const turno = rnd(turnosPool)
            const correo = `${nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}.${apellido.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}${Math.floor(10 + Math.random() * 89)}@utp.ac.pa`
            const tel1 = `6${Math.floor(100 + Math.random() * 899)}-${Math.floor(1000 + Math.random() * 8999)}`
            const tel2 = `6${Math.floor(100 + Math.random() * 899)}-${Math.floor(1000 + Math.random() * 8999)}`

            const tiposEscenario = ['tecnico_listo', 'licenciatura_completa', 'ingenieria_completa', 'incompleto']
            const chosen = escenario === 'aleatorio' ? rnd(tiposEscenario) : escenario

            let carrera = 'LIC. EN DESAR. Y GEST. DE SOF.'
            let plan = 'LIC. EN DESARROLLO Y GESTIÓN DE SOFTWARE-2023'
            let ano = 4
            let credAprob = 132
            let credTot = 148
            let hSocial = 60
            let hVol = 25
            let indice = (1.85 + Math.random() * 0.95).toFixed(2)
            let ingles = true
            let pazSalvo = true
            let capHonor = Number(indice) >= 2.55
            let habTec = true
            let habLic = true
            let habIng = false

            if (chosen === 'ingenieria_completa') {
              carrera = 'INGENIERÍA DE SOFTWARE'
              plan = 'INGENIERÍA DE SOFTWARE-2021'
              ano = 5
              credAprob = 178
              credTot = 178
              hSocial = 60
              hVol = 30
              habTec = true
              habLic = true
              habIng = true
            } else if (chosen === 'licenciatura_completa') {
              credAprob = 148
              credTot = 148
              habTec = true
              habLic = true
              habIng = false
            } else if (chosen === 'incompleto') {
              ano = 3
              credAprob = 84
              credTot = 148
              hSocial = 35
              hVol = 10
              indice = '1.78'
              ingles = false
              pazSalvo = false
              capHonor = false
              habTec = false
              habLic = false
              habIng = false
            }

            await runPgCommand(`
              INSERT INTO usuarios (cedula_login, nombre, correo, password_hash, rol, area_cargo, activo)
              VALUES ('${cedula}', '${nombre} ${apellido}', '${correo}', '123456', 'Estudiante', 'Estudiante', TRUE);

              INSERT INTO estudiantes (
                usuario_id, matricula, cedula, nombres, apellidos, correo_institucional,
                facultad, carrera, plan_estudio, sede, ano_estudio, turno,
                telefono, telefono_secundario, correo_secundario, direccion,
                creditos_aprobados, creditos_totales, horas_servicio_social, horas_voluntariado,
                indice_academico, ingles_cel, paz_y_salvo, capitulo_honor,
                habilitado_tecnico, habilitado_licenciatura, habilitado_ingenieria
              ) VALUES (
                (SELECT usuario_id FROM usuarios WHERE cedula_login = '${cedula}' LIMIT 1),
                '${matricula}', '${cedula}', '${nombre}', '${apellido}', '${correo}',
                'INGENIERÍA DE SISTEMAS COMPUTACIONALES', '${carrera}', '${plan}', '${sede}', ${ano}, '${turno}',
                '${tel1}', '${tel2}', '${correo.replace('@utp.ac.pa', '@gmail.com')}', 'Centro Regional de ${sede}',
                ${credAprob}, ${credTot}, ${hSocial}, ${hVol},
                ${indice}, ${ingles}, ${pazSalvo}, ${capHonor},
                ${habTec}, ${habLic}, ${habIng}
              );
            `)

            const createdRows = await runPgJsonQuery(`
              SELECT ${STUDENT_SELECT_COLUMNS}
              FROM estudiantes e
              LEFT JOIN usuarios u ON e.usuario_id = u.usuario_id
              WHERE e.cedula = '${cedula}' LIMIT 1
            `)

            res.end(JSON.stringify({ ok: true, escenario: chosen, estudiante: createdRows[0] || null }))
            return
          }

          if (url === '/api/db/solicitudes' && req.method === 'GET') {
            const fullUrl = new URL(req.url || '/', 'http://localhost')
            const session = getSession(req, 'Estudiante')
            const cedulaFilter = esc(fullUrl.searchParams.get('cedula') || '')
            const roleHeader = getRequestRole(req)
            const requestFilters: string[] = []

            if (roleHeader === 'Estudiante') {
              if (!session?.cedula || (cedulaFilter && cedulaFilter !== session.cedula)) {
                res.statusCode = 403
                res.end(JSON.stringify({ ok: false, error: 'Solo puede consultar sus propias solicitudes.' }))
                return
              }
              requestFilters.push(`e.cedula = '${esc(session.cedula)}'`)
            } else if (roleHeader === 'Revisor') {
              requestFilters.push(`p.estado::text = 'Confirmado'`)
            } else if (roleHeader === 'Finanzas' || roleHeader === 'Administrador') {
              if (cedulaFilter) requestFilters.push(`e.cedula = '${cedulaFilter}'`)
            } else {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Acceso permitido únicamente a los portales institucionales autenticados.' }))
              return
            }

            const whereClause = requestFilters.length ? `WHERE ${requestFilters.join(' AND ')}` : ''

            const rows = await runPgJsonQuery(`
              SELECT
                s.solicitud_id,
                s.numero_solicitud AS id,
                e.estudiante_id,
                e.cedula,
                e.matricula,
                e.nombres AS nombre,
                e.apellidos AS apellido,
                COALESCE(e.sede, 'Colón') AS centro,
                s.estado::text AS estado,
                s.tipo_titulo AS titulo,
                s.nivel_academico,
                s.enfoque_solicitud,
                e.correo_institucional AS correo,
                COALESCE(e.telefono, '') AS telefono,
                COALESCE(e.telefono_secundario, '') AS "telefonoSecundario",
                COALESCE(e.facultad, 'INGENIERÍA DE SISTEMAS COMPUTACIONALES') AS facultad,
                e.carrera,
                COALESCE(s.nombre_diploma, UPPER(e.nombres || ' ' || e.apellidos)) AS "nombreDiploma",
                COALESCE(e.correo_secundario, '') AS "correoSecundario",
                COALESCE(e.direccion, 'Colón') AS direccion,
                to_char(s.fecha_solicitud, 'DD/MM/YYYY') AS fecha,
                COALESCE(s.observaciones, '') AS observaciones,
                COALESCE(s.fecha_entrega, '') AS "fechaEntrega",
                COALESCE(s.lugar_entrega, '') AS "lugarEntrega",
                COALESCE(s.aprobado_por, '') AS "aprobadoPor",
                COALESCE(e.indice_academico::text, '2.07') AS indice,
                (COALESCE(e.creditos_aprobados, 132)::text || ' / ' || COALESCE(e.creditos_totales, 148)::text || ' cr. (' || COALESCE(e.ano_estudio, 4)::text || '.º año)') AS creditos,
                ((COALESCE(e.horas_servicio_social, 60) + COALESCE(e.horas_voluntariado, 25))::text || ' h (' || COALESCE(e.horas_servicio_social, 60)::text || ' h SSU + ' || COALESCE(e.horas_voluntariado, 25)::text || ' h Vol.)') AS "horasSocial",
                CASE
                  WHEN s.nivel_academico = 'tecnico' AND NOT COALESCE(e.ingles_cel, FALSE) THEN 'No requerido (Salida intermedia)'
                  WHEN COALESCE(e.ingles_cel, TRUE) THEN 'Certificado CEL aprobado'
                  ELSE 'Pendiente certificación CEL'
                END AS "inglesCel",
                CASE WHEN COALESCE(e.paz_y_salvo, TRUE) THEN 'Paz y Salvo al día' ELSE 'Retención en SIPAF' END AS "pazYSalvo",
                COALESCE(s.modalidad_graduacion, 'Práctica Profesional') AS "modalidadGraduacion",
                COALESCE(p.referencia, s.recibo_pago, 'BNC-2026-04821') AS "arancelRecibo",
                ('B/. ' || COALESCE(p.monto, s.monto_arancel, 73.00)::text) AS "arancelMonto",
                COALESCE(p.estado::text, 'En verificacion') AS "pagoEstado",
                COALESCE(p.observaciones, '') AS "pagoObservaciones",
                COALESCE(p.monto, s.monto_arancel, 73.00) AS "pagoMonto",
                COALESCE((
                  SELECT json_agg(json_build_object(
                    'documento_id', d.documento_id,
                    'tipo', d.tipo_documento,
                    'estado', d.estado::text,
                    'observaciones', COALESCE(d.observaciones, ''),
                    'archivoDisponible', COALESCE(
                      d.ruta_archivo LIKE 'private-uploads/%'
                      AND d.ruta_archivo NOT LIKE '%EXONERADO-HONOR%',
                      FALSE
                    )
                  ) ORDER BY d.documento_id)
                  FROM documentos d
                  WHERE d.solicitud_id = s.solicitud_id
                    AND d.tipo_documento IN ('Comprobante de Pago', 'Paz y Salvo')
                ), '[]'::json) AS documentos,
                COALESCE(e.capitulo_honor, FALSE) AS "capituloHonor",
                CASE WHEN s.nivel_academico = 'tecnico' THEN TRUE ELSE COALESCE(e.ingles_cel, TRUE) END AS ingles_ok,
                COALESCE(e.paz_y_salvo, TRUE) AS paz_salvo_ok,
                CASE
                  WHEN s.nivel_academico = 'tecnico' THEN (COALESCE(e.horas_servicio_social, 60) >= 30)
                  ELSE (COALESCE(e.horas_servicio_social, 60) >= 60)
                END AS social_ok,
                (CASE
                  WHEN s.nivel_academico = 'tecnico' THEN (COALESCE(e.habilitado_tecnico, TRUE) OR COALESCE(e.creditos_aprobados, 0) >= 105)
                  WHEN s.nivel_academico = 'ingenieria' THEN (COALESCE(e.habilitado_ingenieria, FALSE) AND COALESCE(e.creditos_aprobados, 0) >= 178)
                  ELSE (COALESCE(e.habilitado_licenciatura, TRUE) AND COALESCE(e.creditos_aprobados, 0) >= 148)
                END) AS plan_ok
              FROM solicitudes_diploma s
              JOIN estudiantes e ON s.estudiante_id = e.estudiante_id
              LEFT JOIN LATERAL (
                SELECT pago_id, monto, referencia, estado, observaciones
                FROM pagos
                WHERE pagos.solicitud_id = s.solicitud_id
                ORDER BY pago_id DESC
                LIMIT 1
              ) p ON TRUE
              ${whereClause}
              ORDER BY s.solicitud_id DESC
            `)
            res.end(JSON.stringify({ ok: true, solicitudes: rows }))
            return
          }

          if (url === '/api/db/documento' && req.method === 'GET') {
            const roleHeader = getRequestRole(req)
            if (!['Finanzas', 'Revisor'].includes(roleHeader)) {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Acceso permitido únicamente a Finanzas o Secretaría General.' }))
              return
            }

            const fullUrl = new URL(req.url || '/', 'http://localhost')
            const documentoId = Number(fullUrl.searchParams.get('documento_id'))
            if (!Number.isSafeInteger(documentoId) || documentoId < 1) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'Identificador de documento no válido.' }))
              return
            }

            const rows = await runPgJsonQuery(`
              SELECT d.ruta_archivo, d.tipo_documento, COALESCE(p.estado::text, '') AS pago_estado
              FROM documentos d
              JOIN solicitudes_diploma s ON s.solicitud_id = d.solicitud_id
              LEFT JOIN LATERAL (
                SELECT estado FROM pagos
                WHERE pagos.solicitud_id = s.solicitud_id
                ORDER BY pago_id DESC
                LIMIT 1
              ) p ON TRUE
              WHERE d.documento_id = ${documentoId}
              LIMIT 1
            `)
            const document = rows[0]
            const financialDocumentTypes = ['Comprobante de Pago', 'Paz y Salvo']
            if (
              !document ||
              (roleHeader === 'Finanzas' && !financialDocumentTypes.includes(String(document.tipo_documento))) ||
              (roleHeader === 'Revisor' && document.pago_estado !== 'Confirmado')
            ) {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'No tiene acceso a este documento en la etapa actual del trámite.' }))
              return
            }
            const storedPath = String(document.ruta_archivo || '')
            const uploadsDirectory = path.resolve(PROJECT_ROOT, 'private-uploads')
            const filePath = path.resolve(PROJECT_ROOT, storedPath)
            const relativePath = path.relative(uploadsDirectory, filePath)
            const extension = path.extname(filePath).toLowerCase()
            const contentTypeByExtension: Record<string, string> = {
              '.pdf': 'application/pdf',
              '.jpg': 'image/jpeg',
              '.jpeg': 'image/jpeg',
              '.png': 'image/png',
            }
            const contentType = contentTypeByExtension[extension]

            if (!storedPath || !relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath) || !contentType) {
              res.statusCode = 404
              res.end(JSON.stringify({ ok: false, error: 'El documento solicitado no está disponible.' }))
              return
            }

            let file: Buffer
            try {
              file = await readFile(filePath)
            } catch (error) {
              if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
                res.statusCode = 404
                res.end(JSON.stringify({ ok: false, error: 'El archivo adjunto ya no está disponible.' }))
                return
              }
              throw error
            }

            res.statusCode = 200
            res.setHeader('Content-Type', contentType)
            res.setHeader('Content-Length', file.length)
            res.setHeader('Content-Disposition', `inline; filename="${path.basename(filePath)}"`)
            res.setHeader('Cache-Control', 'private, no-store')
            res.setHeader('X-Content-Type-Options', 'nosniff')
            res.end(file)
            return
          }

          if (url === '/api/db/solicitudes' && req.method === 'POST') {
            const session = getSession(req, 'Estudiante')
            if (!session || session.role !== 'Estudiante') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Solo una cuenta estudiantil puede registrar solicitudes.' }))
              return
            }
            const body = await readBody()
            const cedula = esc(session.cedula)
            const titulo = esc(body.titulo || 'Técnico en Desarrollo de Software')
            const nivel = esc(body.nivel_academico || 'tecnico')
            const enfoque = esc(body.enfoque_solicitud || 'curricular')
            const modalidad = esc(body.modalidad_graduacion || 'Práctica Profesional')
            const recibo = esc(body.recibo_pago || 'BNC-2026-04821')
            const nombreDiploma = esc(body.nombreDiploma || 'ISRAEL VERGARA')
            const correoSecundario = esc(body.correo_secundario || '')
            const telefono = esc(body.telefono || '')
            const telefonoSecundario = esc(body.telefono_secundario || '')
            const esExonerado = recibo === 'EXONERADO-HONOR'
            const montoPago = esExonerado ? 0.00 : 73.00
            const estadoInicial = 'Pendiente'
            const estadoPagoInicial = 'En verificacion'
            const observaciones = esc(body.observaciones || '')

            if (!correoSecundario || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoSecundario) || !telefono || !telefonoSecundario) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'Complete un correo personal válido y ambos teléfonos de contacto.' }))
              return
            }

            // Prevenir duplicidad de solicitudes activas para el mismo nivel académico
            const existing = await runPgJsonQuery(`
              SELECT s.numero_solicitud, s.estado::text AS estado
              FROM solicitudes_diploma s
              JOIN estudiantes e ON s.estudiante_id = e.estudiante_id
              WHERE e.cedula = '${cedula}'
                AND s.nivel_academico = '${nivel}'
                AND s.estado NOT IN ('Rechazada')
              ORDER BY s.solicitud_id DESC
              LIMIT 1
            `)

            if (existing && existing.length > 0) {
              const prev = existing[0]
              res.statusCode = 409
              res.end(JSON.stringify({
                ok: false,
                error:
                  prev.estado === 'Requiere correccion'
                    ? `Ya mantiene el trámite ${prev.numero_solicitud} pendiente de subsanación. Corríjalo directamente en Consultas → Estado de Solicitud.`
                    : `Ya cuenta con una solicitud activa o aprobada (${prev.numero_solicitud}) para este nivel académico.`,
              }))
              return
            }

            const submittedDocuments = Array.isArray(body.documentos) ? body.documentos : []
            const fileDefinitions = [
              { tipo: 'pago', requerido: !esExonerado, nombre: 'Comprobante de pago', prefijo: 'comprobante-pago' },
              { tipo: 'pazSalvo', requerido: true, nombre: 'Paz y Salvo', prefijo: 'paz-y-salvo' },
            ]
            const filesToSave: { filename: string; bytes: Buffer; tipoDocumento: string }[] = []
            const allowedExtensions = new Set(['.pdf', '.jpg', '.jpeg', '.png'])
            for (const definition of fileDefinitions) {
              const submitted = submittedDocuments.find((item: any) => item?.tipo === definition.tipo)
              if (!submitted) {
                if (definition.requerido) {
                  res.statusCode = 400
                  res.end(JSON.stringify({ ok: false, error: `Adjunte el documento requerido: ${definition.nombre}.` }))
                  return
                }
                continue
              }

              const extension = path.extname(String(submitted.nombre || '')).toLowerCase()
              const encoded = String(submitted.contenido || '')
              if (!allowedExtensions.has(extension) || !encoded || encoded.length > Math.ceil(MAX_UPLOAD_BYTES / 3) * 4 + 4) {
                res.statusCode = 400
                res.end(JSON.stringify({ ok: false, error: `${definition.nombre}: formato o tamaño no válido.` }))
                return
              }

              const bytes = Buffer.from(encoded, 'base64')
              const hasValidSignature =
                (extension === '.pdf' && bytes.subarray(0, 5).toString('ascii') === '%PDF-') ||
                (extension === '.png' && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') ||
                ((extension === '.jpg' || extension === '.jpeg') && bytes.subarray(0, 3).toString('hex') === 'ffd8ff')
              if (
                !bytes.length ||
                bytes.length > MAX_UPLOAD_BYTES ||
                bytes.toString('base64') !== encoded ||
                !hasValidSignature
              ) {
                res.statusCode = 400
                res.end(JSON.stringify({ ok: false, error: `${definition.nombre}: el archivo está dañado o no corresponde a su formato.` }))
                return
              }

              filesToSave.push({
                filename: `${definition.prefijo}${extension}`,
                bytes,
                tipoDocumento: definition.nombre,
              })
            }

            const num = `ST-2026-${String(Math.floor(10000 + Math.random() * 90000))}`
            const targetStaffRole = 'Finanzas'
            const uploadDirectory = path.join(PROJECT_ROOT, 'private-uploads', num)
            await mkdir(uploadDirectory, { recursive: true })
            for (const file of filesToSave) {
              await writeFile(path.join(uploadDirectory, file.filename), file.bytes, { flag: 'wx' })
            }
            const paymentFile = filesToSave.find((file) => file.tipoDocumento === 'Comprobante de pago')
            const pazSalvoFile = filesToSave.find((file) => file.tipoDocumento === 'Paz y Salvo')
            const paymentFilePath = paymentFile
              ? `private-uploads/${num}/${paymentFile.filename}`
              : `private-uploads/${num}/EXONERADO-HONOR`
            const pazSalvoFilePath = pazSalvoFile ? `private-uploads/${num}/${pazSalvoFile.filename}` : ''

            await runPgCommand(`
              BEGIN;

              UPDATE estudiantes
              SET correo_secundario = '${correoSecundario}',
                  telefono = '${telefono}',
                  telefono_secundario = '${telefonoSecundario}'
              WHERE cedula = '${cedula}';

              INSERT INTO solicitudes_diploma (
                numero_solicitud, estudiante_id, tipo_titulo, nivel_academico,
                enfoque_solicitud, modalidad_graduacion, nombre_diploma, recibo_pago, monto_arancel, estado, observaciones
              )
              VALUES (
                '${num}',
                COALESCE((SELECT estudiante_id FROM estudiantes WHERE cedula = '${cedula}' LIMIT 1), 1),
                '${titulo}', '${nivel}', '${enfoque}', '${modalidad}', '${nombreDiploma}',
                '${recibo}', ${montoPago}, '${estadoInicial}', '${observaciones}'
              );

              INSERT INTO documentos (solicitud_id, tipo_documento, ruta_archivo, estado, observaciones)
              VALUES
                ((SELECT solicitud_id FROM solicitudes_diploma WHERE numero_solicitud = '${num}' LIMIT 1), 'Copia de Cédula', '/uploads/${num}/cedula_${cedula}.pdf', 'Validado', 'Adjuntado en solicitud'),
                ((SELECT solicitud_id FROM solicitudes_diploma WHERE numero_solicitud = '${num}' LIMIT 1), 'Comprobante de Pago', '${paymentFilePath}', 'Pendiente', '${esExonerado ? 'Exoneración pendiente de validación SIPAF' : 'Pendiente revisión SIPAF Finanzas'}'),
                ((SELECT solicitud_id FROM solicitudes_diploma WHERE numero_solicitud = '${num}' LIMIT 1), 'Paz y Salvo', '${pazSalvoFilePath}', 'Pendiente', 'Pendiente de revisión SIPAF Finanzas');

              INSERT INTO pagos (solicitud_id, monto, fecha_pago, referencia, ruta_comprobante, estado, observaciones)
              VALUES
                ((SELECT solicitud_id FROM solicitudes_diploma WHERE numero_solicitud = '${num}' LIMIT 1), ${montoPago}, CURRENT_TIMESTAMP, '${recibo}', '${paymentFilePath}', '${estadoPagoInicial}', '${esExonerado ? 'Exonerado por Capítulo de Honor' : 'Pendiente de verificación en SIPAF Finanzas'}');

              INSERT INTO historial_estados (solicitud_id, usuario_id, estado_anterior, estado_nuevo, comentario)
              VALUES (
                (SELECT solicitud_id FROM solicitudes_diploma WHERE numero_solicitud = '${num}' LIMIT 1),
                COALESCE((SELECT usuario_id FROM estudiantes WHERE cedula = '${cedula}' LIMIT 1), 1),
                'Inicio', '${estadoInicial}', 'Solicitud registrada en Portal Estudiantil'
              );

              INSERT INTO notificaciones (solicitud_id, usuario_id, mensaje, leida, canal)
              VALUES (
                (SELECT solicitud_id FROM solicitudes_diploma WHERE numero_solicitud = '${num}' LIMIT 1),
                COALESCE((SELECT usuario_id FROM estudiantes WHERE cedula = '${cedula}' LIMIT 1), 1),
                'Solicitud ${num} registrada y enviada a validación financiera SIPAF.',
                FALSE, 'Sistema'
              );

              INSERT INTO notificaciones (solicitud_id, usuario_id, mensaje, leida, canal)
              SELECT
                (SELECT solicitud_id FROM solicitudes_diploma WHERE numero_solicitud = '${num}' LIMIT 1),
                u.usuario_id,
                'Nueva solicitud ${num} (${nombreDiploma}) pendiente de validación en SIPAF Finanzas.',
                FALSE, 'Sistema'
              FROM usuarios u
              WHERE u.rol = '${targetStaffRole}' AND u.activo = TRUE;

              COMMIT;
            `)
            queueLiveUpdate(['Finanzas', 'Administrador'], [session.userId])
            res.end(JSON.stringify({ ok: true, numero_solicitud: num, estado: estadoInicial }))
            return
          }

          if (url === '/api/db/solicitudes/subsanar' && req.method === 'POST') {
            const session = getSession(req, 'Estudiante')
            if (!session || session.role !== 'Estudiante') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Solo una cuenta estudiantil puede subsanar solicitudes.' }))
              return
            }
            const body = await readBody()
            const id = esc(body.id)
            const recibo = esc(body.recibo_pago || '')
            const nombreDiploma = esc(body.nombreDiploma || '')
            const modalidad = esc(body.modalidad_graduacion || '')
            const nota = esc(body.observaciones || 'Expediente subsanado por el estudiante.')

            const currentRows = await runPgJsonQuery(`
              SELECT
                s.solicitud_id,
                s.estado::text AS estado,
                COALESCE(e.usuario_id, 1) AS est_usuario_id,
                COALESCE(p.estado::text, 'En verificacion') AS pago_estado
              FROM solicitudes_diploma s
              JOIN estudiantes e ON s.estudiante_id = e.estudiante_id
              LEFT JOIN LATERAL (
                SELECT estado FROM pagos WHERE pagos.solicitud_id = s.solicitud_id ORDER BY pago_id DESC LIMIT 1
              ) p ON TRUE
              WHERE s.numero_solicitud = '${id}'
              LIMIT 1
            `)

            if (!currentRows || currentRows.length === 0) {
              res.statusCode = 404
              res.end(JSON.stringify({ ok: false, error: 'Solicitud no encontrada.' }))
              return
            }

            const cur = currentRows[0]
            if (Number(cur.est_usuario_id) !== session.userId) {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Solo puede subsanar sus propias solicitudes.' }))
              return
            }
            const needsFinance = cur.pago_estado !== 'Confirmado'
            const nextEstado = needsFinance ? 'Pendiente' : 'En revision'
            const targetRole = needsFinance ? 'Finanzas' : 'Revisor'

            await runPgCommand(`
              UPDATE solicitudes_diploma
              SET
                nombre_diploma = COALESCE(NULLIF('${nombreDiploma}', ''), nombre_diploma),
                modalidad_graduacion = COALESCE(NULLIF('${modalidad}', ''), modalidad_graduacion),
                recibo_pago = COALESCE(NULLIF('${recibo}', ''), recibo_pago),
                observaciones = '${nota}',
                estado = '${nextEstado}'
              WHERE numero_solicitud = '${id}';

              ${needsFinance ? `
              UPDATE pagos
              SET
                referencia = COALESCE(NULLIF('${recibo}', ''), referencia),
                estado = 'En verificacion'::estado_pago_enum,
                observaciones = 'Comprobante corregido por el estudiante: ' || '${nota}'
              WHERE solicitud_id = ${Number(cur.solicitud_id)};
              ` : ''}

              INSERT INTO historial_estados (solicitud_id, usuario_id, estado_anterior, estado_nuevo, comentario)
              VALUES (${Number(cur.solicitud_id)}, ${Number(cur.est_usuario_id)}, '${esc(cur.estado)}', '${nextEstado}', '[Subsanación Estudiante] ${nota}');

              INSERT INTO notificaciones (solicitud_id, usuario_id, mensaje, leida, canal)
              SELECT ${Number(cur.solicitud_id)}, u.usuario_id,
                'El estudiante subsanó la solicitud ${id}. Lista para nueva revisión en ${needsFinance ? 'SIPAF Finanzas' : 'SISEG Secretaría'}.',
                FALSE, 'Sistema'
              FROM usuarios u
              WHERE u.rol = '${targetRole}' AND u.activo = TRUE;
            `)
            queueLiveUpdate([targetRole, 'Administrador'], [Number(cur.est_usuario_id)])
            res.end(JSON.stringify({ ok: true, id, estado: nextEstado }))
            return
          }

          if (url === '/api/db/validar-pago' && req.method === 'POST') {
            const session = getSession(req, 'Finanzas')
            const roleHeader = getRequestRole(req)
            if (!session || roleHeader !== 'Finanzas') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Acceso exclusivo para Sistema SIPAF Finanzas.' }))
              return
            }
            const body = await readBody()
            const id = esc(body.id)
            const estadoPago = esc(body.estadoPago || '')
            if (!id || !['Confirmado', 'Rechazado'].includes(estadoPago)) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'Decisión financiera no válida.' }))
              return
            }
            const pazYSalvo = body.pazYSalvo === true
            const analista = esc(body.analista || 'Finanzas UTP')
            const operatorId = session.userId
            const comentarioTexto = String(body.comentario || '').trim()
            if (estadoPago === 'Confirmado' && !pazYSalvo) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'Confirme el Paz y Salvo SIPAF antes de liberar el expediente.' }))
              return
            }
            if (estadoPago === 'Rechazado' && !comentarioTexto) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'Indique el motivo por el que se observa el comprobante.' }))
              return
            }
            const comentario = esc(
              comentarioTexto ||
                (estadoPago === 'Confirmado'
                  ? 'Arancel y Paz y Salvo SIPAF confirmados.'
                  : 'Comprobante observado por Finanzas.')
            )

            const prevRows = await runPgJsonQuery(`
              SELECT s.solicitud_id, s.estado::text AS estado_actual,
                COALESCE(e.usuario_id, 1) AS est_usuario_id,
                COALESCE(p.estado::text, 'En verificacion') AS pago_actual,
                COALESCE(e.paz_y_salvo, TRUE) AS paz_y_salvo_actual,
                COALESCE(e.capitulo_honor, FALSE) AS capitulo_honor,
                COALESCE(p.monto, s.monto_arancel, 73.00) AS monto_arancel
              FROM solicitudes_diploma s
              JOIN estudiantes e ON e.estudiante_id = s.estudiante_id
              LEFT JOIN LATERAL (
                SELECT estado, monto FROM pagos
                WHERE pagos.solicitud_id = s.solicitud_id
                ORDER BY pago_id DESC LIMIT 1
              ) p ON TRUE
              WHERE s.numero_solicitud = '${id}'
              LIMIT 1
            `)
            if (!prevRows?.length) {
              res.statusCode = 404
              res.end(JSON.stringify({ ok: false, error: 'Solicitud no encontrada.' }))
              return
            }
            const prevEstado = esc(prevRows[0].estado_actual)
            const prevPago = esc(prevRows[0].pago_actual)
            if (
              estadoPago === 'Confirmado' &&
              (prevRows[0].paz_y_salvo_actual !== true ||
                (Number(prevRows[0].monto_arancel) === 0 && prevRows[0].capitulo_honor !== true))
            ) {
              res.statusCode = 409
              res.end(JSON.stringify({ ok: false, error: 'El expediente no cumple el Paz y Salvo o la exoneración no está habilitada en SIPAF.' }))
              return
            }
            if (
              !['Pendiente', 'En revision'].includes(prevEstado) ||
              ['Confirmado', 'Rechazado'].includes(prevPago)
            ) {
              res.statusCode = 409
              res.end(JSON.stringify({
                ok: false,
                error: 'Este pago ya fue resuelto o el expediente no está pendiente de validación financiera.',
              }))
              return
            }
            const nextSolEstado = estadoPago === 'Rechazado' ? 'Requiere correccion' : 'En revision'

            const notifEst =
              estadoPago === 'Confirmado'
                ? `SIPAF Finanzas confirmó su pago en ${id}. Expediente en Secretaría General.`
                : `SIPAF Finanzas observó el comprobante de ${id}: ${comentario}`

            await runPgCommand(`
              INSERT INTO pagos (solicitud_id, monto, fecha_pago, referencia, ruta_comprobante, estado, observaciones)
              SELECT s.solicitud_id, COALESCE(s.monto_arancel, 73.00), CURRENT_TIMESTAMP, COALESCE(s.recibo_pago, 'BNC-2026'), '/uploads/' || s.numero_solicitud || '/recibo.pdf', '${estadoPago}'::estado_pago_enum, '${comentario}'
              FROM solicitudes_diploma s
              WHERE s.numero_solicitud = '${id}'
                AND NOT EXISTS (SELECT 1 FROM pagos p WHERE p.solicitud_id = s.solicitud_id);

              UPDATE pagos
              SET
                estado = '${estadoPago}'::estado_pago_enum,
                observaciones = '${comentario}',
                fecha_pago = CASE WHEN '${estadoPago}' = 'Confirmado' THEN CURRENT_TIMESTAMP ELSE fecha_pago END
              WHERE solicitud_id = (SELECT solicitud_id FROM solicitudes_diploma WHERE numero_solicitud = '${id}' LIMIT 1);

              UPDATE documentos
              SET
                estado = CASE
                  WHEN tipo_documento = 'Comprobante de Pago' AND '${estadoPago}' = 'Confirmado' THEN 'Validado'::estado_documento_enum
                  WHEN tipo_documento = 'Comprobante de Pago' THEN 'Rechazado'::estado_documento_enum
                  WHEN tipo_documento = 'Paz y Salvo' AND ${pazYSalvo} THEN 'Validado'::estado_documento_enum
                  ELSE 'Rechazado'::estado_documento_enum
                END,
                observaciones = CASE
                  WHEN tipo_documento = 'Comprobante de Pago' THEN '${comentario}'
                  WHEN ${pazYSalvo} THEN 'Paz y Salvo verificado por SIPAF Finanzas.'
                  ELSE 'Retención financiera: verificar Paz y Salvo.'
                END
              WHERE solicitud_id = (SELECT solicitud_id FROM solicitudes_diploma WHERE numero_solicitud = '${id}' LIMIT 1)
                AND tipo_documento IN ('Comprobante de Pago', 'Paz y Salvo');

              UPDATE estudiantes
              SET paz_y_salvo = ${pazYSalvo}
              WHERE estudiante_id = (SELECT estudiante_id FROM solicitudes_diploma WHERE numero_solicitud = '${id}' LIMIT 1);

              UPDATE solicitudes_diploma
              SET
                estado = '${nextSolEstado}'::estado_solicitud_enum,
                observaciones = ${estadoPago === 'Rechazado' ? `'${comentario}'` : 'observaciones'}
              WHERE numero_solicitud = '${id}';

              INSERT INTO revisiones (solicitud_id, usuario_revisor_id, area, resultado, comentarios)
              SELECT solicitud_id, ${operatorId}, 'SIPAF Finanzas',
                CASE WHEN '${estadoPago}' = 'Confirmado' THEN 'Aprobada'::resultado_revision_enum ELSE 'Rechazada'::resultado_revision_enum END,
                '${comentario}'
              FROM solicitudes_diploma WHERE numero_solicitud = '${id}';

              INSERT INTO historial_estados (solicitud_id, usuario_id, estado_anterior, estado_nuevo, comentario)
              SELECT solicitud_id, ${operatorId}, '${prevEstado}', '${nextSolEstado}',
                '[SIPAF · ${analista}] ${comentario}'
              FROM solicitudes_diploma WHERE numero_solicitud = '${id}';

              INSERT INTO notificaciones (solicitud_id, usuario_id, mensaje, leida, canal)
              SELECT s.solicitud_id, COALESCE(e.usuario_id, 1), '${esc(notifEst)}', FALSE, 'Sistema'
              FROM solicitudes_diploma s JOIN estudiantes e ON s.estudiante_id = e.estudiante_id
              WHERE s.numero_solicitud = '${id}';

              ${estadoPago === 'Confirmado' ? `
              INSERT INTO notificaciones (solicitud_id, usuario_id, mensaje, leida, canal)
              SELECT s.solicitud_id, u.usuario_id, 'Pago conciliado en SIPAF para ' || s.numero_solicitud || '. Habilitada para auditoría en SISEG.', FALSE, 'Sistema'
              FROM solicitudes_diploma s
              CROSS JOIN usuarios u
              WHERE s.numero_solicitud = '${id}' AND u.rol = 'Revisor' AND u.activo = TRUE;
              ` : ''}
            `)
            queueLiveUpdate(
              estadoPago === 'Confirmado' ? ['Revisor', 'Administrador'] : ['Administrador'],
              [Number(prevRows[0].est_usuario_id)]
            )
            res.end(JSON.stringify({ ok: true, id, estadoPago, pazYSalvo }))
            return
          }

          if (url === '/api/db/estudiantes-sipaf' && req.method === 'GET') {
            const roleHeader = getRequestRole(req)
            if (roleHeader !== 'Finanzas') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Exclusivo para Finanzas.' }))
              return
            }
            const rows = await runPgJsonQuery(`
              SELECT
                estudiante_id, cedula, matricula, nombres, apellidos,
                COALESCE(sede, 'COLÓN') AS sede, carrera,
                COALESCE(paz_y_salvo, TRUE) AS paz_y_salvo,
                COALESCE(capitulo_honor, FALSE) AS capitulo_honor
              FROM estudiantes ORDER BY estudiante_id ASC
            `)
            res.end(JSON.stringify({ ok: true, estudiantes: rows }))
            return
          }

          if (url === '/api/db/actualizar-sipaf' && req.method === 'POST') {
            const roleHeader = getRequestRole(req)
            if (roleHeader !== 'Finanzas') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Exclusivo para Finanzas.' }))
              return
            }
            const body = await readBody()
            const estId = Number(body.estudiante_id)
            const paz = Boolean(body.paz_y_salvo)
            await runPgCommand(`UPDATE estudiantes SET paz_y_salvo = ${paz} WHERE estudiante_id = ${estId};`)
            res.end(JSON.stringify({ ok: true }))
            return
          }

          if (url === '/api/db/validar' && req.method === 'POST') {
            const session = getSession(req, 'Revisor')
            const roleHeader = getRequestRole(req)
            if (!session || roleHeader !== 'Revisor') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Acceso exclusivo para SISEG Secretaría General.' }))
              return
            }
            const body = await readBody()
            const id = esc(body.id)
            const nuevoEstado = esc(body.estado || 'Aprobada')
            const comentario = esc(body.comentario || 'Validado por Secretaría General')
            const fechaEntrega = esc(body.fechaEntrega || '')
            const lugarEntrega = esc(body.lugarEntrega || '')
            const aprobadoPor = esc(body.aprobadoPor || 'Secretaría General UTP')
            const operatorId = session.userId
            const allowedDecisions = ['Aprobada', 'Requiere correccion', 'Rechazada']
            const parsedDeliveryDate = new Date(`${fechaEntrega}T00:00:00Z`)
            if (!id || !allowedDecisions.includes(nuevoEstado)) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'Dictamen académico no válido.' }))
              return
            }
            if (nuevoEstado !== 'Aprobada' && !String(body.comentario || '').trim()) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'Indique el motivo del dictamen para informar al estudiante.' }))
              return
            }
            if (
              nuevoEstado === 'Aprobada' &&
              (!/^\d{4}-\d{2}-\d{2}$/.test(fechaEntrega) ||
                Number.isNaN(parsedDeliveryDate.getTime()) ||
                parsedDeliveryDate.toISOString().slice(0, 10) !== fechaEntrega ||
                !lugarEntrega)
            ) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'Indique una fecha válida y el lugar de entrega antes de aprobar.' }))
              return
            }

            const prevRows = await runPgJsonQuery(`
              SELECT
                s.estado::text AS estado_actual,
                COALESCE(e.usuario_id, 1) AS est_usuario_id,
                COALESCE(p.estado::text, 'En verificacion') AS pago_actual,
                CASE
                  WHEN s.nivel_academico = 'tecnico' THEN (COALESCE(e.habilitado_tecnico, TRUE) OR COALESCE(e.creditos_aprobados, 0) >= 105)
                  WHEN s.nivel_academico = 'ingenieria' THEN (COALESCE(e.habilitado_ingenieria, FALSE) AND COALESCE(e.creditos_aprobados, 0) >= 178)
                  ELSE (COALESCE(e.habilitado_licenciatura, TRUE) AND COALESCE(e.creditos_aprobados, 0) >= 148)
                END AS plan_ok,
                (s.nivel_academico = 'tecnico' OR COALESCE(e.ingles_cel, TRUE)) AS ingles_ok,
                CASE
                  WHEN s.nivel_academico = 'tecnico' THEN (COALESCE(e.horas_servicio_social, 60) >= 30)
                  ELSE (COALESCE(e.horas_servicio_social, 60) >= 60)
                END AS social_ok,
                COALESCE(e.paz_y_salvo, TRUE) AS paz_salvo_ok
              FROM solicitudes_diploma s
              JOIN estudiantes e ON e.estudiante_id = s.estudiante_id
              LEFT JOIN LATERAL (
                SELECT estado FROM pagos
                WHERE pagos.solicitud_id = s.solicitud_id
                ORDER BY pago_id DESC
                LIMIT 1
              ) p ON TRUE
              WHERE s.numero_solicitud = '${id}'
              LIMIT 1
            `)
            if (!prevRows?.length) {
              res.statusCode = 404
              res.end(JSON.stringify({ ok: false, error: 'Solicitud no encontrada.' }))
              return
            }
            const previous = prevRows[0]
            const prevEstado = esc(previous.estado_actual)
            if (prevEstado !== 'En revision' || previous.pago_actual !== 'Confirmado') {
              res.statusCode = 409
              res.end(JSON.stringify({ ok: false, error: 'El expediente debe tener el aval de Finanzas y estar en revisión de Secretaría.' }))
              return
            }
            const checklist = body.checklist
            if (
              nuevoEstado === 'Aprobada' &&
              (!checklist?.plan || !checklist?.ingles || !checklist?.social || !checklist?.pazSalvo ||
                !previous.plan_ok || !previous.ingles_ok || !previous.social_ok || !previous.paz_salvo_ok)
            ) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'No se cumplen todos los requisitos de la lista de cotejo académica.' }))
              return
            }
            const displayFechaEntrega = fechaEntrega ? fechaEntrega.split('-').reverse().join('/') : ''

            const notifEst =
              nuevoEstado === 'Aprobada'
                ? `Solicitud ${id} aprobada. Retiro programado: ${displayFechaEntrega} (${lugarEntrega}).`
                : nuevoEstado === 'Rechazada'
                  ? `Solicitud ${id} rechazada por Secretaría General: ${comentario}`
                  : `Secretaría General solicitó subsanar ${id}: ${comentario}`

            await runPgCommand(`
              UPDATE solicitudes_diploma
              SET
                estado = '${nuevoEstado}',
                observaciones = '${comentario}',
                fecha_entrega = ${nuevoEstado === 'Aprobada' ? `'${fechaEntrega}'` : 'fecha_entrega'},
                lugar_entrega = ${nuevoEstado === 'Aprobada' ? `'${lugarEntrega}'` : 'lugar_entrega'},
                aprobado_por = ${nuevoEstado === 'Aprobada' ? `'${aprobadoPor}'` : 'aprobado_por'}
              WHERE numero_solicitud = '${id}';

              INSERT INTO revisiones (solicitud_id, usuario_revisor_id, area, resultado, comentarios)
              SELECT solicitud_id, ${operatorId}, 'Secretaría General',
                CASE WHEN '${nuevoEstado}' = 'Aprobada' THEN 'Aprobada'::resultado_revision_enum
                     WHEN '${nuevoEstado}' = 'Rechazada' THEN 'Rechazada'::resultado_revision_enum
                     ELSE 'Correccion'::resultado_revision_enum END,
                '${comentario}'
              FROM solicitudes_diploma WHERE numero_solicitud = '${id}';

              INSERT INTO historial_estados (solicitud_id, usuario_id, estado_anterior, estado_nuevo, comentario)
              SELECT solicitud_id, ${operatorId}, '${prevEstado}', '${nuevoEstado}',
                '[SISEG · ${aprobadoPor}] ${comentario}${nuevoEstado === 'Aprobada' && fechaEntrega ? ` | Entrega: ${fechaEntrega}` : ''}'
              FROM solicitudes_diploma WHERE numero_solicitud = '${id}';

              INSERT INTO notificaciones (solicitud_id, usuario_id, mensaje, leida, canal)
              SELECT s.solicitud_id, COALESCE(e.usuario_id, 1), '${esc(notifEst)}', FALSE, 'Sistema'
              FROM solicitudes_diploma s JOIN estudiantes e ON s.estudiante_id = e.estudiante_id
              WHERE s.numero_solicitud = '${id}';
            `)
            queueLiveUpdate(['Administrador'], [Number(previous.est_usuario_id)])
            res.end(JSON.stringify({ ok: true, id, estado: nuevoEstado, fechaEntrega, lugarEntrega, aprobadoPor }))
            return
          }

          if (url === '/api/db/marcar-entregado' && req.method === 'POST') {
            const session = getSession(req, 'Revisor')
            const roleHeader = getRequestRole(req)
            if (!session || roleHeader !== 'Revisor') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Exclusivo para Secretaría General.' }))
              return
            }
            const body = await readBody()
            const id = esc(body.id)
            const entregadoPor = esc(body.entregadoPor || 'Secretaría General UTP')
            const operatorId = session.userId

            const prevRows = await runPgJsonQuery(`
              SELECT s.estado::text AS estado_actual, COALESCE(e.usuario_id, 1) AS est_usuario_id
              FROM solicitudes_diploma s
              JOIN estudiantes e ON e.estudiante_id = s.estudiante_id
              WHERE s.numero_solicitud = '${id}' LIMIT 1
            `)
            const prevEstado = esc(prevRows?.[0]?.estado_actual || 'Aprobada')
            if (prevEstado === 'Entregada') {
              res.end(JSON.stringify({ ok: true, id, estado: 'Entregada' }))
              return
            }

            await runPgCommand(`
              UPDATE solicitudes_diploma
              SET estado = 'Entregada'
              WHERE numero_solicitud = '${id}';

              INSERT INTO historial_estados (solicitud_id, usuario_id, estado_anterior, estado_nuevo, comentario)
              SELECT solicitud_id, ${operatorId}, '${prevEstado}', 'Entregada',
                'Diploma entregado físicamente en ventanilla por ${entregadoPor}'
              FROM solicitudes_diploma WHERE numero_solicitud = '${id}';

              INSERT INTO notificaciones (solicitud_id, usuario_id, mensaje, leida, canal)
              SELECT s.solicitud_id, COALESCE(e.usuario_id, 1),
                'Constancia oficial: Su diploma (${id}) fue registrado como ENTREGADO en ventanilla.',
                FALSE, 'Sistema'
              FROM solicitudes_diploma s JOIN estudiantes e ON s.estudiante_id = e.estudiante_id
              WHERE s.numero_solicitud = '${id}';
            `)
            queueLiveUpdate(['Administrador'], [Number(prevRows[0].est_usuario_id)])
            res.end(JSON.stringify({ ok: true, id, estado: 'Entregada' }))
            return
          }

          if (url === '/api/db/usuarios' && req.method === 'GET') {
            const roleHeader = getRequestRole(req)
            if (roleHeader !== 'Administrador') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Exclusivo para Administración DITIC.' }))
              return
            }
            const usuarios = await runPgJsonQuery(`
              SELECT
                usuario_id, COALESCE(cedula_login, '-') AS cedula, nombre, correo,
                rol::text AS rol, COALESCE(area_cargo, rol::text) AS area_cargo,
                activo, to_char(fecha_creacion, 'DD/MM/YYYY HH24:MI') AS fecha_creacion
              FROM usuarios ORDER BY usuario_id ASC
            `)
            res.end(JSON.stringify({ ok: true, usuarios }))
            return
          }

          if (url === '/api/db/usuarios' && req.method === 'POST') {
            const roleHeader = getRequestRole(req)
            if (roleHeader !== 'Administrador') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Exclusivo para Administración DITIC.' }))
              return
            }
            const body = await readBody()
            const cedula = esc(body.cedula)
            const nombre = esc(body.nombre)
            const correo = esc(body.correo)
            const rol = esc(body.rol || 'Revisor')
            const areaCargo = esc(
              body.area_cargo ||
                (rol === 'Finanzas'
                  ? 'Área Financiera'
                  : rol === 'Administrador'
                    ? 'Administrador DITIC'
                    : rol === 'Revisor'
                      ? 'Secretaría General'
                      : 'Estudiante')
            )

            if (!cedula || !nombre || !correo) {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: 'Complete cédula, nombre y correo.' }))
              return
            }

            const dup = await runPgJsonQuery(`
              SELECT usuario_id FROM usuarios
              WHERE cedula_login = '${cedula}' OR LOWER(correo) = LOWER('${correo}')
              LIMIT 1
            `)
            if (dup && dup.length > 0) {
              res.statusCode = 409
              res.end(JSON.stringify({ ok: false, error: 'Ya existe una cuenta con esa cédula o correo institucional.' }))
              return
            }

            await runPgCommand(`
              INSERT INTO usuarios (cedula_login, nombre, correo, password_hash, rol, area_cargo, activo)
              VALUES ('${cedula}', '${nombre}', '${correo}', '123456', '${rol}'::rol_usuario, '${areaCargo}', TRUE);
            `)

            if (rol === 'Estudiante') {
              const parts = nombre.split(/\s+/)
              const nom = esc(parts[0] || 'Estudiante')
              const ape = esc(parts.slice(1).join(' ') || 'UTP')
              const mat = `2024-${Math.floor(1000 + Math.random() * 8999)}`
              await runPgCommand(`
                INSERT INTO estudiantes (
                  usuario_id, matricula, cedula, nombres, apellidos, correo_institucional,
                  facultad, carrera, plan_estudio, sede, ano_estudio, turno,
                  creditos_aprobados, creditos_totales, horas_servicio_social, horas_voluntariado,
                  indice_academico, ingles_cel, paz_y_salvo, capitulo_honor,
                  habilitado_tecnico, habilitado_licenciatura, habilitado_ingenieria
                ) VALUES (
                  (SELECT usuario_id FROM usuarios WHERE cedula_login = '${cedula}' LIMIT 1),
                  '${mat}', '${cedula}', '${nom}', '${ape}', '${correo}',
                  'INGENIERÍA DE SISTEMAS COMPUTACIONALES', 'LIC. EN DESAR. Y GEST. DE SOF.',
                  'LIC. EN DESARROLLO Y GESTIÓN DE SOFTWARE-2023', 'PANAMÁ', 4, 'DIURNO',
                  148, 148, 60, 20, 2.30, TRUE, TRUE, FALSE, TRUE, TRUE, FALSE
                );
              `)
            }

            res.end(JSON.stringify({ ok: true }))
            return
          }

          if (url === '/api/db/usuarios/actualizar' && req.method === 'POST') {
            const roleHeader = getRequestRole(req)
            if (roleHeader !== 'Administrador') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Exclusivo para Administración DITIC.' }))
              return
            }
            const body = await readBody()
            const usuarioId = Number(body.usuario_id)
            const rol = body.rol ? esc(body.rol) : null
            const activo = typeof body.activo === 'boolean' ? body.activo : null

            const sets: string[] = []
            if (rol) {
              const areaCargo =
                rol === 'Finanzas'
                  ? 'Área Financiera'
                  : rol === 'Administrador'
                    ? 'Administrador DITIC'
                    : rol === 'Revisor'
                      ? 'Secretaría General'
                      : 'Estudiante'
              sets.push(`rol = '${rol}'::rol_usuario`, `area_cargo = '${areaCargo}'`)
            }
            if (activo !== null) sets.push(`activo = ${activo}`)

            if (sets.length > 0 && usuarioId) {
              await runPgCommand(`UPDATE usuarios SET ${sets.join(', ')} WHERE usuario_id = ${usuarioId};`)
              for (const [token, activeSession] of sessions) {
                if (activeSession.userId !== usuarioId) continue
                sessions.delete(token)
                for (const client of liveClients) {
                  if (client.token === token) closeLiveClient(client, true)
                }
              }
              queueLiveUpdate(['Administrador'])
            }
            res.end(JSON.stringify({ ok: true }))
            return
          }

          if (url === '/api/db/auditoria' && req.method === 'GET') {
            const roleHeader = getRequestRole(req)
            if (roleHeader !== 'Administrador') {
              res.statusCode = 403
              res.end(JSON.stringify({ ok: false, error: 'Exclusivo para Administración DITIC.' }))
              return
            }
            const logs = await runPgJsonQuery(`
              SELECT
                h.historial_id, s.numero_solicitud, COALESCE(u.nombre, 'Sistema') AS usuario,
                COALESCE(u.rol::text, 'Sistema') AS rol, COALESCE(h.estado_anterior, 'Inicio') AS estado_anterior,
                h.estado_nuevo, COALESCE(h.comentario, '') AS comentario,
                to_char(h.fecha_cambio, 'DD/MM/YYYY HH24:MI') AS fecha
              FROM historial_estados h
              JOIN solicitudes_diploma s ON h.solicitud_id = s.solicitud_id
              LEFT JOIN usuarios u ON h.usuario_id = u.usuario_id
              ORDER BY h.historial_id DESC LIMIT 100
            `)
            res.end(JSON.stringify({ ok: true, logs }))
            return
          }

          if (url === '/api/db/notificaciones' && req.method === 'GET') {
            const session = getSession(req, String(req.headers['x-user-role'] || ''))
            const requestedRole = String(req.headers['x-user-role'] || '')
            if (!session || requestedRole !== session.role) {
              res.statusCode = session ? 403 : 401
              res.end(JSON.stringify({ ok: false, error: 'La sesión no está autorizada para consultar estas notificaciones.' }))
              return
            }
            const notifications = await runPgJsonQuery(`
              SELECT
                n.notificacion_id, s.numero_solicitud, n.mensaje, n.leida,
                n.canal::text AS canal, to_char(n.fecha_envio, 'DD/MM/YYYY HH24:MI') AS fecha
              FROM notificaciones n
              JOIN solicitudes_diploma s ON n.solicitud_id = s.solicitud_id
              WHERE n.usuario_id = ${session.userId}
              ORDER BY n.notificacion_id DESC LIMIT 30
            `)
            res.end(JSON.stringify({ ok: true, notificaciones: notifications }))
            return
          }

          if (url === '/api/db/notificaciones/leer' && req.method === 'POST') {
            const session = getSession(req, String(req.headers['x-user-role'] || ''))
            const requestedRole = String(req.headers['x-user-role'] || '')
            if (!session || requestedRole !== session.role) {
              res.statusCode = session ? 403 : 401
              res.end(JSON.stringify({ ok: false, error: 'La sesión no está autorizada para actualizar estas notificaciones.' }))
              return
            }
            const body = await readBody()
            const notificacionId = Number(body.notificacion_id || 0)
            if (notificacionId) {
              await runPgCommand(`UPDATE notificaciones SET leida = TRUE WHERE notificacion_id = ${notificacionId} AND usuario_id = ${session.userId};`)
            } else {
              await runPgCommand(`UPDATE notificaciones SET leida = TRUE WHERE usuario_id = ${session.userId};`)
            }
            res.end(JSON.stringify({ ok: true }))
            return
          }

          res.statusCode = 404
          res.end(JSON.stringify({ ok: false, error: 'Endpoint no encontrado' }))
        } catch (error: any) {
          res.statusCode = 500
          res.end(JSON.stringify({ ok: false, error: error?.message || 'Error en PostgreSQL 18' }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), diploUtpV2MultiSystemApi()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        estudiante: path.resolve(import.meta.dirname, 'estudiante.html'),
        finanzas: path.resolve(import.meta.dirname, 'finanzas.html'),
        secretaria: path.resolve(import.meta.dirname, 'secretaria.html'),
        admin: path.resolve(import.meta.dirname, 'admin.html'),
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 8444,
    strictPort: false,
  },
})
