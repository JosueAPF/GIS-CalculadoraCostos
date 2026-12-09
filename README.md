# GIS · Costos por proyecto (MVP 100 % cliente)

## Uso
- Local: abrir `index.html`. Pruebas: `node test.js`.
- GitHub Pages: subir estos archivos a la raíz del repositorio; Settings > Pages > Deploy from a branch > main / root.

## Datos y respaldos
- Se guardan en `localStorage`: solo en ese navegador y dispositivo. No hay sincronización ni multiusuario.
- Borrar los datos del navegador los elimina. Exportar respaldo con frecuencia.
- Para pasar datos a otro equipo: exportar e importar. Importar reemplaza proyectos con el mismo id y conserva los demás (no fusiona cambios).
- No subir respaldos JSON al repositorio: pueden contener información de la empresa.
- Sin autenticación: la página es pública y cualquiera puede usarla, pero no ve tus datos.

## Estructura y modelo
`calc.js` reglas y validación de respaldos; `app.js` interfaz; `style.css`; `test.js`.
JSON: `{app, version, exportado, proyectos:[{id, nombre, params, personal[], transporte[], compras[]}]}`

## Decisiones técnicas
JavaScript sin framework ni compilación (la especificación sugería React + Vite y Bootstrap): se publica tal cual en Pages.

## Supuestos a confirmar
Parámetros por proyecto (con los valores iniciales del Excel); moneda como etiqueta editable, sin conversión; se muestran 2 decimales sin redondear cálculos.

## Pendiente de GIS
Gastos reales y presupuesto vs real (no implementado); campos del proyecto; estados e historial; usuarios y permisos; significado de "trayectos por viaje"; categorías; exportación PDF/Excel; trabajo sin conexión; validación contable de tasas e ISR.

## Pruebas
Automatizadas: aritmética de CT-02 a CT-11 y respaldos. Falta: comparar con `GIS_Calculadora_Costos.xlsx` y probar en dispositivos reales (CT-01, CT-12).
