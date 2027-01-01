# Asistente de IA

## Configuración

En la aplicación de escritorio, abrí Menú → Herramientas → Panel de IA y pulsá Configurar. También podés abrir Configurar IA directamente desde Herramientas. Elegí OpenAI, Claude, Gemini u Ollama. El modelo es editable. Los valores iniciales son sugerencias y dependen de la disponibilidad en tu cuenta.

Podés guardar una clave para cada proveedor y alternar desde Configurar. No hay cambio automático al agotar la cuota. Revisá el contexto antes de enviarlo al siguiente proveedor.

Para proveedores externos ingresá una clave de API y pulsá Guardar clave. DevSplit la guarda en el almacén de credenciales del sistema. Podés eliminarla desde el mismo diálogo. Las claves no se guardan en las preferencias ni se incluyen en el log del editor. Las suscripciones de chat y las claves de API pueden tener facturación independiente.

Ollama requiere un servidor local disponible en 127.0.0.1 y el modelo instalado. El puerto predeterminado es 11434. No se envían claves a Ollama.

## Consultar y modificar

1. Abrí un archivo si querés incluir contenido. En Contexto a enviar elegí Sin archivo, Selección actual o Archivo actual.
2. Escribí la consulta. Enviar consulta autoriza compartir la pregunta y el contexto elegido con el proveedor. Revisá previamente cualquier dato sensible.
3. Para proponer una modificación elegí Proponer cambios. Revisar cambios muestra la comparación y permite editar la propuesta.
4. Aprobá para aplicar el cambio al archivo abierto. Si el archivo cambió desde la consulta, se rechaza la propuesta. Podés deshacer desde el panel o desde el editor. Guardá el archivo manualmente.

Cada consulta es independiente. El asistente trabaja sobre la selección o el archivo activo, con un máximo de 80 KB para la solicitud completa. No ejecuta comandos ni guarda archivos por su cuenta.

## Consumo y presupuesto

La respuesta muestra los tokens reportados por el proveedor y el costo estimado. La barra inferior muestra el total de la última consulta. En Configurar podés editar las tarifas por millón de tokens, el máximo de salida y un presupuesto mensual estimado en USD. El presupuesto se calcula localmente por mes UTC y se aplica a las consultas de esta instalación.

La comprobación previa usa una estimación conservadora del tamaño de entrada y el límite de salida. Las tarifas reales, caché, descuentos, impuestos y condiciones del proveedor pueden cambiar el importe. El presupuesto local no garantiza un límite de facturación. Si una consulta falla o el proveedor no informa consumo, la estimación queda incompleta y se bloquean las consultas con presupuesto activo hasta el próximo mes o hasta desactivar ese presupuesto. Configurá también límites en el proveedor.

Tarifas de referencia editables de [OpenAI](https://developers.openai.com/api/docs/pricing), [Claude](https://platform.claude.com/docs/en/about-claude/pricing) y [Gemini](https://ai.google.dev/gemini-api/docs/pricing).

---

# AI assistant

Open Menu → Tools → AI panel in the desktop app, then Settings. You can also open AI settings directly from Tools. Choose OpenAI, Claude, Gemini or Ollama and edit the model as needed. External API keys are stored in the system credential store. Ollama uses the local server at 127.0.0.1, port 11434 by default.

You can save a key for each provider and switch in Settings. There is no automatic fallback when a quota is exhausted. Review context before sending it to another provider.

Choose No file, Current selection or Current file before sending. Send request authorizes sharing the question and selected context with the provider. Each request is independent and limited to 80 KB in total.

To change text, choose Propose changes, review the diff and edit the proposal if needed. Approve and apply changes the open file in memory. Stale proposals are rejected. Undo is available in the panel and editor. Save manually.

The response shows reported tokens and estimated cost. Settings includes editable rates, output limit and a local monthly USD budget. Estimates are not billing guarantees. Failed requests or missing usage make the estimate incomplete and block requests with an active budget until the next month or until the budget is disabled. Set provider-side limits too.
