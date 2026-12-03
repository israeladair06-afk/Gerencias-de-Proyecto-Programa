# DIPLO-UTP — Versión 2.0 (Ecosistema Multi-Sistema Independiente por Rol)

Esta carpeta contiene la **Versión 2** de la plataforma de Gestión y Seguimiento de Diplomas de la **Universidad Tecnológica de Panamá (UTP)**, diseñada con **4 sistemas web independientes** conectados en tiempo real a la misma base de datos **PostgreSQL 18 (`diploutp`)**.

> La **Versión 1** original se mantiene intacta en la carpeta raíz del proyecto.

---

## Sistemas Independientes Incluidos

| Sistema | URL Local (Puerto 8444) | Rol Exclusivo |
| :--- | :--- | :--- |
| **Directorio Central UTP** | `http://localhost:8444/` | Hub Institucional |
| **1. Matrícula UTP (Estudiantes)** | `http://localhost:8444/estudiante.html` | `Estudiante` |
| **2. SIPAF Finanzas UTP** | `http://localhost:8444/finanzas.html` | `Finanzas` |
| **3. SISEG Secretaría General** | `http://localhost:8444/secretaria.html` | `Revisor` |
| **4. Consola DITIC Admin** | `http://localhost:8444/admin.html` | `Administrador` |

Las sesiones del servidor se mantienen en cookies `HttpOnly` separadas por rol; el navegador no puede elegir el rol de una sesión enviando solo una cabecera. Puede abrir portales de roles distintos en pestañas separadas y observar cómo los cambios de **Finanzas** y **Secretaría General** se reflejan en el **Portal del Estudiante**. Iniciar sesión de nuevo en el mismo rol reemplaza la sesión anterior de ese rol en ese navegador.

---

## Cómo ejecutar la Versión 2

1. Ejecute con doble clic el archivo `iniciar_v2.bat`, o desde terminal en esta carpeta `version-2`:
   ```bash
   npm run dev
   ```
2. Abra `http://localhost:8444/` en su navegador.

## Actualizaciones en tiempo real

Los portales autenticados mantienen una conexión Server-Sent Events (SSE). El servidor envía únicamente una señal de actualización a la cuenta propietaria o a los roles que deben actuar; cada portal vuelve a consultar sus datos autorizados. No se transmiten expedientes completos por el canal SSE.

La conexión usa heartbeat cada 25 segundos, agrupa cambios cercanos para reducir ráfagas y admite hasta 300 conexiones simultáneas. Si SSE se interrumpe, la interfaz vuelve a sincronizarse cada 30 segundos y recupera el estado al reconectar. Las sesiones vencen a las 8 horas; reiniciar el servidor de desarrollo invalida las sesiones activas y requiere iniciar sesión otra vez.

## Alcance de despliegue

La API PostgreSQL y el canal SSE de esta versión están conectados al servidor de desarrollo de Vite. `npm run build` por sí solo no despliega esa API. Antes de exponer la prueba fuera de una red local aislada, se necesita un backend de producción con HTTPS, secretos fuera del código, cuentas de prueba y controles de acceso revisados.
