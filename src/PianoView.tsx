import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Music } from 'lucide-react';

const WHITE_W = 56;
const WHITE_H = 140;
const BLACK_W = 34;
const BLACK_H = 88;
const N_WHITE = 10;
const PIANO_W = WHITE_W * N_WHITE;

interface WhiteKey {
  name: string;
  baseMidi: number;
  code: string;
  index: number;
}
interface BlackKey {
  name: string;
  baseMidi: number;
  code: string;
  whiteIndex: number;
}

const WHITE_KEYS: WhiteKey[] = [
  { name: 'C', baseMidi: 60, code: 'KeyA', index: 0 },
  { name: 'D', baseMidi: 62, code: 'KeyS', index: 1 },
  { name: 'E', baseMidi: 64, code: 'KeyD', index: 2 },
  { name: 'F', baseMidi: 65, code: 'KeyF', index: 3 },
  { name: 'G', baseMidi: 67, code: 'KeyG', index: 4 },
  { name: 'A', baseMidi: 69, code: 'KeyH', index: 5 },
  { name: 'B', baseMidi: 71, code: 'KeyJ', index: 6 },
  { name: 'C', baseMidi: 72, code: 'KeyK', index: 7 },
  { name: 'D', baseMidi: 74, code: 'KeyL', index: 8 },
  { name: 'E', baseMidi: 76, code: 'Semicolon', index: 9 },
];

const BLACK_KEYS: BlackKey[] = [
  { name: 'C#', baseMidi: 61, code: 'KeyW', whiteIndex: 0 },
  { name: 'D#', baseMidi: 63, code: 'KeyE', whiteIndex: 1 },
  { name: 'F#', baseMidi: 66, code: 'KeyT', whiteIndex: 3 },
  { name: 'G#', baseMidi: 68, code: 'KeyY', whiteIndex: 4 },
  { name: 'A#', baseMidi: 70, code: 'KeyU', whiteIndex: 5 },
  { name: 'C#', baseMidi: 73, code: 'KeyO', whiteIndex: 7 },
  { name: 'D#', baseMidi: 75, code: 'KeyP', whiteIndex: 8 },
];

const CODE_MAP: Record<string, { baseMidi: number; name: string }> = {};
WHITE_KEYS.forEach((k) => (CODE_MAP[k.code] = { baseMidi: k.baseMidi, name: k.name }));
BLACK_KEYS.forEach((k) => (CODE_MAP[k.code] = { baseMidi: k.baseMidi, name: k.name }));

const CODE_LABEL: Record<string, string> = {
  KeyA: 'A',
  KeyS: 'S',
  KeyD: 'D',
  KeyF: 'F',
  KeyG: 'G',
  KeyH: 'H',
  KeyJ: 'J',
  KeyK: 'K',
  KeyL: 'L',
  Semicolon: ';',
  KeyW: 'W',
  KeyE: 'E',
  KeyT: 'T',
  KeyY: 'Y',
  KeyU: 'U',
  KeyO: 'O',
  KeyP: 'P',
};

interface ActiveNote {
  osc: OscillatorNode;
  gain: GainNode;
}

function noteToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface Props {
  onClose: () => void;
}

export function PianoView({ onClose }: Props) {
  const [pressed, setPressed] = useState<Set<string>>(new Set());
  const [octaveShift, setOctaveShift] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeRef = useRef<Map<string, ActiveNote>>(new Map());

  const getCtx = useCallback((): AudioContext => {
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
    if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume();
    return audioCtxRef.current;
  }, []);

  const playNote = useCallback(
    (code: string, midi: number) => {
      if (activeRef.current.has(code)) return;
      const ctx = getCtx();
      const freq = noteToFreq(midi);
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      filter.Q.value = 0.4;

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.5, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.22, now + 0.25);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);

      activeRef.current.set(code, { osc, gain });
    },
    [getCtx]
  );

  const stopNote = useCallback((code: string) => {
    const node = activeRef.current.get(code);
    if (!node || !audioCtxRef.current) return;
    const ctx = audioCtxRef.current;
    const now = ctx.currentTime;
    node.gain.gain.cancelScheduledValues(now);
    node.gain.gain.setValueAtTime(node.gain.gain.value, now);
    node.gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    node.osc.stop(now + 0.75);
    activeRef.current.delete(code);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.code === 'KeyZ') {
        e.preventDefault();
        setOctaveShift((o) => Math.max(-2, o - 1));
        return;
      }
      if (e.code === 'KeyX') {
        e.preventDefault();
        setOctaveShift((o) => Math.min(2, o + 1));
        return;
      }
      const note = CODE_MAP[e.code];
      if (!note) return;
      e.preventDefault();
      setPressed((prev) => {
        if (prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!CODE_MAP[e.code]) return;
      e.preventDefault();
      stopNote(e.code);
      setPressed((prev) => {
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onClose, stopNote]);

  const prevPressedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const prev = prevPressedRef.current;
    pressed.forEach((code) => {
      if (!prev.has(code)) {
        const note = CODE_MAP[code];
        if (note) playNote(code, note.baseMidi + octaveShift * 12);
      }
    });
    prevPressedRef.current = new Set(pressed);
  }, [pressed, octaveShift, playNote]);

  useEffect(() => {
    return () => {
      activeRef.current.forEach((_, code) => stopNote(code));
      audioCtxRef.current?.close();
    };
  }, [stopNote]);

  const baseOctave = 4 + octaveShift;

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '9px var(--sp-4)',
          borderBottom: '1px solid var(--c-b1)',
        }}
      >
        <Music size={13} color="var(--muted-foreground)" strokeWidth={2} />
        <span
          style={{
            flex: 1,
            fontSize: 12,
            fontFamily: 'var(--font-sys)',
            color: 'var(--c-t3)',
            letterSpacing: '-0.01em',
          }}
        >
          Piano
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--c-t5)' }}>
            Z / X
          </span>
          <button
            onClick={() => setOctaveShift((o) => Math.max(-2, o - 1))}
            style={{
              background: 'var(--c-badge-bg)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--r-sm)',
              width: 22,
              height: 22,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--c-t3)',
            }}
          >
            <ChevronLeft size={12} strokeWidth={2} />
          </button>
          <span
            style={{
              fontSize: 11,
              fontFamily: 'var(--font-mono)',
              color: 'var(--c-t2)',
              minWidth: 24,
              textAlign: 'center',
            }}
          >
            C{baseOctave}
          </span>
          <button
            onClick={() => setOctaveShift((o) => Math.min(2, o + 1))}
            style={{
              background: 'var(--c-badge-bg)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--r-sm)',
              width: 22,
              height: 22,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--c-t3)',
            }}
          >
            <ChevronRight size={12} strokeWidth={2} />
          </button>
        </div>

        <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--c-t6)' }}>
          ESC to close
        </span>
      </div>

      {/* Piano */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start',
          padding: '20px 0 24px',
          background: 'var(--background)',
        }}
      >
        <div style={{ position: 'relative', width: PIANO_W, height: WHITE_H, userSelect: 'none' }}>
          {WHITE_KEYS.map((k) => {
            const isPressed = pressed.has(k.code);
            return (
              <div
                key={k.code}
                onMouseDown={() => {
                  setPressed((prev) => {
                    const next = new Set(prev);
                    next.add(k.code);
                    return next;
                  });
                  playNote(k.code, k.baseMidi + octaveShift * 12);
                }}
                onMouseUp={() => {
                  stopNote(k.code);
                  setPressed((prev) => {
                    const next = new Set(prev);
                    next.delete(k.code);
                    return next;
                  });
                }}
                onMouseLeave={() => {
                  if (pressed.has(k.code)) {
                    stopNote(k.code);
                    setPressed((prev) => {
                      const next = new Set(prev);
                      next.delete(k.code);
                      return next;
                    });
                  }
                }}
                style={{
                  position: 'absolute',
                  left: k.index * WHITE_W,
                  top: 0,
                  width: WHITE_W - 2,
                  height: WHITE_H,
                  background: isPressed ? 'var(--accent-muted)' : 'rgba(245,245,245,0.93)',
                  borderRadius: '0 0 5px 5px',
                  border: isPressed ? '1px solid var(--accent-text)' : '1px solid rgba(0,0,0,0.25)',
                  boxShadow: isPressed
                    ? 'inset 0 -2px 0 var(--accent-muted)'
                    : 'inset 0 -3px 0 rgba(0,0,0,0.15)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  paddingBottom: 8,
                  gap: 2,
                  zIndex: 1,
                  transition: 'background 0.04s, border-color 0.04s',
                }}
              >
                <span
                  style={{
                    fontSize: 9,
                    fontFamily: 'var(--font-mono)',
                    color: isPressed ? 'var(--accent-text)' : 'rgba(0,0,0,0.3)',
                    lineHeight: 1,
                  }}
                >
                  {k.name}
                  {k.index === 0 || k.index === 7 ? baseOctave + (k.index >= 7 ? 1 : 0) : ''}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    color: isPressed ? 'var(--accent)' : 'rgba(0,0,0,0.45)',
                    fontWeight: 600,
                    lineHeight: 1,
                  }}
                >
                  {CODE_LABEL[k.code]}
                </span>
              </div>
            );
          })}

          {BLACK_KEYS.map((k) => {
            const isPressed = pressed.has(k.code);
            const leftOffset =
              k.whiteIndex * WHITE_W + Math.round(WHITE_W * 0.62) - Math.floor(BLACK_W / 2);
            return (
              <div
                key={k.code}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setPressed((prev) => {
                    const next = new Set(prev);
                    next.add(k.code);
                    return next;
                  });
                  playNote(k.code, k.baseMidi + octaveShift * 12);
                }}
                onMouseUp={(e) => {
                  e.stopPropagation();
                  stopNote(k.code);
                  setPressed((prev) => {
                    const next = new Set(prev);
                    next.delete(k.code);
                    return next;
                  });
                }}
                onMouseLeave={() => {
                  if (pressed.has(k.code)) {
                    stopNote(k.code);
                    setPressed((prev) => {
                      const next = new Set(prev);
                      next.delete(k.code);
                      return next;
                    });
                  }
                }}
                style={{
                  position: 'absolute',
                  left: leftOffset,
                  top: 0,
                  width: BLACK_W,
                  height: BLACK_H,
                  background: isPressed ? 'var(--accent)' : '#1c1c1e',
                  borderRadius: '0 0 4px 4px',
                  border: isPressed
                    ? '1px solid var(--accent-text)'
                    : '1px solid rgba(255,255,255,0.06)',
                  boxShadow: isPressed
                    ? '0 2px 8px var(--accent-muted)'
                    : '0 3px 6px rgba(0,0,0,0.6)',
                  cursor: 'pointer',
                  zIndex: 3,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  paddingBottom: 7,
                  gap: 2,
                  transition: 'background 0.04s, border-color 0.04s',
                }}
              >
                <span
                  style={{
                    fontSize: 9,
                    fontFamily: 'var(--font-mono)',
                    color: isPressed ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.3)',
                    lineHeight: 1,
                  }}
                >
                  {k.name}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontFamily: 'var(--font-mono)',
                    color: isPressed ? '#fff' : 'rgba(255,255,255,0.45)',
                    fontWeight: 600,
                    lineHeight: 1,
                  }}
                >
                  {CODE_LABEL[k.code]}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          padding: '7px var(--sp-4)',
          borderTop: '1px solid var(--c-b1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
        }}
      >
        <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--c-t6)' }}>
          white: A–; · black: W E T Y U O P · octave: Z / X
        </span>
      </div>
    </motion.div>
  );
}
