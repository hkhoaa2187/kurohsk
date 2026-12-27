import React, { useEffect, useRef, useState } from 'react';
import { Mic, Play, Square, Volume2 } from 'lucide-react';
import { extractHanzi } from '../lib/text';

interface Props {
  targetText: string;
  compact?: boolean;
}

export const ShadowingRecorder: React.FC<Props> = ({ targetText, compact = false }) => {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recognized, setRecognized] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setRecognized('');
    setErrorMsg(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
  }, [targetText]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {}
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg(null);
    setRecognized('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Trình duyệt không hỗ trợ ghi âm micro.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);

      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.lang = 'zh-CN';
          rec.interimResults = true;
          rec.continuous = true;
          rec.onresult = (ev: any) => {
            let txt = '';
            for (let i = 0; i < ev.results.length; i++) {
              txt += ev.results[i][0]?.transcript || '';
            }
            setRecognized(txt);
          };
          rec.onerror = () => {};
          rec.start();
          recognitionRef.current = rec;
        } catch {}
      }
    } catch {
      setErrorMsg('Chưa cấp quyền micro. Vui lòng cho phép trình duyệt dùng micro.');
    }
  };

  const stopRecording = () => {
    setRecording(false);
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    } catch {}
    try {
      recognitionRef.current?.stop();
    } catch {}
  };

  const playMine = () => {
    if (!audioUrl) return;
    const a = new Audio(audioUrl);
    a.play().catch(() => {});
  };

  const targetChars = extractHanzi(targetText);
  const spokenChars = extractHanzi(recognized);
  let matchCount = 0;
  if (targetChars && spokenChars) {
    const used = new Set<number>();
    for (const ch of spokenChars) {
      for (let i = 0; i < targetChars.length; i++) {
        if (!used.has(i) && targetChars[i] === ch) {
          used.add(i);
          matchCount++;
          break;
        }
      }
    }
  }
  const matchPct = targetChars.length ? Math.round((matchCount / targetChars.length) * 100) : 0;

  if (compact) {
    return (
      <div className="shadowing-compact">
        <div className="shadowing-compact-controls">
          {!recording ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={startRecording}
              title="Ghi âm nhại theo câu hiện tại (Shadowing)"
              aria-label="Ghi âm nhại theo"
            >
              <Mic size={14} color="var(--coral)" />{' '}
              <span className="shadowing-btn-label">Nhại theo</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-coral btn-sm shadowing-rec-active"
              onClick={stopRecording}
              aria-label="Dừng ghi âm"
            >
              <Square size={12} fill="currentColor" />{' '}
              <span className="shadowing-btn-label">Dừng ghi</span>
            </button>
          )}
          {audioUrl && !recording && (
            <button
              type="button"
              className="btn btn-jade btn-sm"
              onClick={playMine}
              title="Nghe lại giọng bạn vừa ghi âm"
              aria-label="Nghe lại giọng bạn"
            >
              <Play size={12} fill="currentColor" />{' '}
              <span className="shadowing-btn-label">Nghe lại</span>
            </button>
          )}
        </div>
        {(errorMsg || recognized) && (
          <div className="shadowing-feedback">
            {errorMsg && <span style={{ color: 'var(--coral)' }}>{errorMsg}</span>}
            {recognized && (
              <span>
                Nhận diện: <strong className="hanzi" style={{ color: 'var(--text)' }}>{recognized}</strong>
                {targetChars.length > 0 && (
                  <strong style={{ marginLeft: 6, color: matchPct >= 75 ? 'var(--jade)' : 'var(--amber)' }}>
                    ({matchPct}%)
                  </strong>
                )}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="shadowing-bar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Volume2 size={13} color="var(--amber)" /> Luyện nói (Shadowing):
        </span>

        {!recording ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={startRecording}
            style={{ padding: '5px 10px', fontSize: 12 }}
          >
            <Mic size={13} color="var(--coral)" /> Ghi âm nhại theo
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-coral btn-sm"
            onClick={stopRecording}
            style={{ padding: '5px 10px', fontSize: 12 }}
          >
            <Square size={12} fill="currentColor" /> Dừng ghi âm
          </button>
        )}

        {audioUrl && !recording && (
          <button
            type="button"
            className="btn btn-jade btn-sm"
            onClick={playMine}
            style={{ padding: '5px 10px', fontSize: 12 }}
          >
            <Play size={12} fill="currentColor" /> Nghe lại giọng bạn
          </button>
        )}
      </div>

      {errorMsg && (
        <div style={{ fontSize: 11, color: 'var(--coral)', marginTop: 6 }}>{errorMsg}</div>
      )}

      {recognized && (
        <div style={{ fontSize: 12, marginTop: 6, color: 'var(--text-secondary)' }}>
          Máy nhận diện:{' '}
          <strong className="hanzi" style={{ color: 'var(--text)' }}>
            {recognized}
          </strong>
          {targetChars.length > 0 && (
            <span
              style={{
                marginLeft: 8,
                fontWeight: 700,
                color: matchPct >= 75 ? 'var(--jade)' : 'var(--amber)',
              }}
            >
              (Khớp ~{matchPct}%)
            </span>
          )}
        </div>
      )}
    </div>
  );
};
