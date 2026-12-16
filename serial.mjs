const maxLineLength = 256;
const idleLimitMs = 2000;

function sampleFromLine(line) {
  let value;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  if (!Number.isFinite(value?.pv) || !Number.isFinite(value?.load)) return null;
  const clamp = number => Math.max(0, Math.min(12, number));
  return {pv: clamp(value.pv) * (10.35 / 12), load: clamp(value.load)};
}

export function bindSerial({serial, button, status, receiveSample, setLive}) {
  let active = null;
  let opening = false;

  function setDisconnected(message) { setLive(false);
    button.textContent = 'Ligar ESP32 / USB';
    button.disabled = false;
    status.textContent = message;
  }

  async function releasePort(session) {
    // Clean up both locks even if one stream has already failed on disconnect.
    try { session.reader?.releaseLock(); } catch { /* lock already gone */ }
    try { session.writer?.releaseLock(); } catch { /* lock already gone */ }
    if (!session.opened) return null;
    try { await session.port.close(); } catch (error) { return error; }
    return null;
  }

  function requestStop(session, reason) {
    if (session.stopReason || session.closing) return;
    session.stopReason = reason;
    button.disabled = true;
    status.textContent = 'A fechar a porta USB…';
    void session.reader.cancel().catch(() => { /* the read loop handles stream errors */ });
  }

  async function readLoop(session) {
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    let line = '';
    let discarding = false;
    let lastSample = performance.now();
    let reason = 'USB interrompido · porta desligada. Últimas leituras mantidas.';
    const watchdog = setInterval(() => {
      if (!session.stopReason && performance.now() - lastSample >= idleLimitMs) {
        setLive(false); status.textContent = 'USB sem dados · controlos locais disponíveis';
      }
    }, 500);

    try {
      while (!session.stopReason) {
        const {value, done} = await session.reader.read();
        if (done || session.stopReason) break;

        for (const character of decoder.decode(value, {stream: true})) {
          if (session.stopReason) break;
          if (character === '\n') {
            const sample = discarding ? null : sampleFromLine(line);
            line = '';
            discarding = false;
            if (!sample) continue;

            setLive(true); const flags = receiveSample(sample);
            try {
              await session.writer.write(encoder.encode(JSON.stringify(flags) + '\n'));
            } catch (error) {
              throw new Error(`falha ao enviar o estado dos LEDs (${error.message})`);
            }
            if (session.stopReason) break;
            lastSample = performance.now();
            status.textContent = 'USB ligado · ADC em tempo real';
          } else if (!discarding) {
            if (line.length < maxLineLength) {
              line += character;
            } else {
              // A tail of an overlong record must not be accepted as a fresh packet.
              line = '';
              discarding = true;
            }
          }
        }
      }
    } catch (error) {
      reason = `USB interrompido · ${error.message}. Últimas leituras mantidas.`;
    } finally {
      clearInterval(watchdog);
      session.closing = true;
      button.disabled = true;
      const closeError = await releasePort(session);
      active = null;
      if (closeError && session.stopReason === 'USB desligado') {
        setDisconnected(`USB · erro ao fechar a porta (${closeError.message}).`);
      } else {
        setDisconnected(session.stopReason || reason);
      }
    }
  }

  serial?.addEventListener?.('disconnect', event => {
    if (active?.port === (event.port ?? event.target)) {
      requestStop(active, 'USB interrompido · cabo ou porta desligada. Últimas leituras mantidas.');
    }
  });

  // requestPort needs a trusted user action, so call it directly in this handler.
  button.onclick = async () => {
    if (opening || active?.stopReason || active?.closing) return;
    if (active) {
      const session = active;
      requestStop(session, 'USB desligado');
      await session.finished;
      return;
    }
    if (!serial) {
      setDisconnected('Web Serial indisponível. Abre o site diretamente no Chrome ou Edge do computador.');
      return;
    }

    opening = true;
    button.disabled = true;
    status.textContent = 'A abrir a porta USB…';
    const session = {opened: false, stopReason: ''};
    try {
      session.port = await serial.requestPort({filters:[{usbVendorId:0x10c4,usbProductId:0xea60}]});
      await session.port.open({baudRate: 115200});
      session.opened = true;
      session.reader = session.port.readable.getReader();
      session.writer = session.port.writable.getWriter();
      active = session;
      button.textContent = 'Desligar USB';
      status.textContent = 'Ligado · à espera de ADC';
      session.finished = readLoop(session);
    } catch (error) {
      await releasePort(session);
      const message = error.name === 'NotFoundError' ? 'Seleção da porta USB cancelada.'
        : `Não foi possível abrir a porta USB · ${error.message}`;
      setDisconnected(message);
    } finally {
      opening = false;
      if (!active?.stopReason && !active?.closing) button.disabled = false;
    }
  };
}
