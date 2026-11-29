# Nuevos usuarios de prueba — LogiMap (v113)

Guía rápida y simplificada para sumar testers sin filtrar la versión completa.

---

## 1. Cómo entra cada tester

- **Solo con cuenta de Google** (se eliminó *"Entrar sin Google"* y el modo sin cuenta).
- **No hace falta crear contraseñas manuales**: Google valida su identidad y tu servidor (`POST /api/auth/google`) le asigna el plan según su Gmail.
- **Todo usuario nuevo arranca en Plan Gratis** automáticamente. Si alguien comparte la app o el APK con otra persona, esa otra persona también arranca en Gratis.

---

## 2. Qué tiene Gratis vs Pro

| Función | Gratis ($0) | Pro |
| :--- | :--- | :--- |
| **Puntos por día** | Hasta **10 puntos** | Ilimitados (500/día) |
| **Optimización de ruta** | Línea recta | Por **calles reales** (OSRM) |
| **Planillas PDF** | General + **1 PDF propio** (con marca de agua LogiMap) | Hasta **10 PDFs** sin marca de agua |
| **Modo Dupla (2 personas)** | No incluido | Incluido |

> Las restricciones importantes (**calles reales** y **Modo Dupla**) también están bloqueadas en el servidor (`403 PLAN_PRO_REQUERIDO`), no solo en la pantalla del celular.

---

## 3. Cómo darle 10 días de Pro a un tester

1. El tester entra con su **Gmail** (o te lo pasa antes).
   - Desde **Perfil → Ver Gratis vs Pro / Activar Pro → Solicitar activación Pro**, la app ya le copia un mensaje listo con su Gmail para mandártelo.
2. Vos corrés este comando en **PowerShell** (reemplazando `URL_SERVIDOR`, `TU_CLAVE_ESTADISTICAS` y el Gmail del tester):

```powershell
Invoke-RestMethod -Method Post -Uri "https://URL_SERVIDOR/api/admin/plan" -Headers @{ Authorization = "Bearer TU_CLAVE_ESTADISTICAS" } -ContentType "application/json" -Body '{"email":"tester@gmail.com","plan":"pro","dias":10}'
```

*(Funciona incluso si el tester todavía no entró nunca a la app: queda pre-autorizado para cuando inicie sesión con ese Gmail).*

3. El tester toca **"Ya me lo activaron · Actualizar"** en su Perfil y pasa a **Pro por 10 días**.
4. **Al día 11** vuelve solo a **Plan Gratis** sin que tengas que tocar nada.

---

## 4. Comandos útiles

**Cortar Pro antes de tiempo (bajarlo a Gratis ahora):**

```powershell
Invoke-RestMethod -Method Post -Uri "https://URL_SERVIDOR/api/admin/plan" -Headers @{ Authorization = "Bearer TU_CLAVE_ESTADISTICAS" } -ContentType "application/json" -Body '{"email":"tester@gmail.com","plan":"gratis"}'
```

**Subir los cambios al servidor (`hivemind`):**

> Por eso si ves `v112` y todavía aparece *"Entrar sin Google"*, es porque los cambios están en tu PC pero todavía no se subieron ni actualizaron en `hivemind`.

```powershell
# En tu PC (D:\waldo\rutavisitas)
git push

# En hivemind
ssh hivemind "git -C ~/rutavisitas pull --ff-only"
```

*(Luego en el celular o navegador, recargá la app para que el Service Worker `v113` tome la nueva versión).*
