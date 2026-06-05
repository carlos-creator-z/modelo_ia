let model, writer, claseAnterior = "";

// Conectar micro:bit por Serial USB
async function conectarSerial() {
  try {
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
    writer = port.writable.getWriter();
    document.getElementById("estado").innerText = "✅ micro:bit conectada";
    document.getElementById("conectar").style.background = "#888";
  } catch (e) {
    alert("Error al conectar: " + e.message);
  }
}

// Iniciar cámara y modelo
async function iniciar() {
  const url = document.getElementById("modelURL").value.trim();
  if (!url) {
    alert("Pega el link de tu modelo primero");
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert("Tu navegador no soporta acceso a la cámara.");
    return;
  }

  const baseUrl = url.endsWith("/") ? url : url + "/";
  const modelURL = baseUrl + "model.json";
  const metadataURL = baseUrl + "metadata.json";

  if (typeof tmImage === "undefined") {
    alert("tmImage no se cargó. Revisa que el script de Teachable Machine esté presente en index.html.");
    return;
  }

  try {
    model = await tmImage.load(modelURL, metadataURL);
  } catch (e) {
    alert("No se pudo cargar el modelo. Revisa el link y que termine con '/'.\n" + e.message);
    return;
  }

  try {
    const webcam = new tmImage.Webcam(300, 300, true);
    await webcam.setup();
    await webcam.play();

    const container = document.getElementById("webcam-container");
    container.innerHTML = "";
    container.appendChild(webcam.webcam);

    loop(webcam);
  } catch (e) {
    alert("No se pudo iniciar la cámara. Asegúrate de usar HTTPS y permitir el acceso.\n" + e.message);
  }
}

// Loop de predicción
async function loop(webcam) {
  webcam.update();
  const predictions = await model.predict(webcam.canvas);

  // Encuentra la clase con mayor probabilidad
  let mejor = predictions.reduce((a, b) =>
    a.probability > b.probability ? a : b
  );
  let clase = mejor.className.toLowerCase().trim();
  let confianza = (mejor.probability * 100).toFixed(0);

  document.getElementById("clase").innerText = `${clase} (${confianza}%)`;

  // Envía a micro:bit solo si cambió la clase y supera el 80% de confianza
  if (writer && clase !== claseAnterior && confianza > 80) {
    const datos = new TextEncoder().encode(clase + "\n");
    await writer.write(datos);
    claseAnterior = clase;
  }

  requestAnimationFrame(() => loop(webcam));
}