import { useEffect, useRef, useState } from "react";
import { Check, Pause, Play } from "lucide-react";
import { useVoices } from "../../../hooks/useStudio";
import { GENDER_LABEL, VOICE_REGIONS, VOICES } from "../../../constants/voices";

/**
 * Chọn 1 trong 6 giọng đọc (3 miền × nữ/nam), mỗi giọng có nút nghe thử (GET /stories/voices → sampleUrl).
 * `value`: mã giọng hoặc null. `defaultOption`: nhãn của lựa chọn null (vd "Giọng mặc định"); bỏ trống thì không hiện.
 */
function VoicePicker({ value, onChange, disabled, defaultOption, defaultHint }) {
  const { data } = useVoices();
  const voices = data?.length ? data : VOICES;
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(null);

  useEffect(() => () => audioRef.current?.pause(), []);

  const togglePlay = (voice) => {
    audioRef.current?.pause();
    if (playing === voice.code) return setPlaying(null);
    const audio = new Audio(voice.sampleUrl);
    audio.onended = () => setPlaying(null);
    audio.onerror = () => setPlaying(null);
    audioRef.current = audio;
    setPlaying(voice.code);
    audio.play().catch(() => setPlaying(null));
  };

  const optionClass = (selected) =>
    `flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
      selected ? "border-primary bg-primary/5 text-navy" : "border-navy/10 bg-white text-navy/75 hover:border-primary/60"
    }`;

  return (
    <div className="space-y-3">
      {defaultOption && (
        <button type="button" disabled={disabled} aria-pressed={value == null} onClick={() => onChange(null)} className={`${optionClass(value == null)} w-full`}>
          <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${value == null ? "border-primary bg-primary text-white" : "border-navy/25"}`}>
            {value == null && <Check size={12} strokeWidth={3} />}
          </span>
          <span className="min-w-0">
            {defaultOption}
            {defaultHint && <span className="block text-xs font-normal text-navy/55">{defaultHint}</span>}
          </span>
        </button>
      )}

      <div role="radiogroup" aria-label="Giọng đọc" className="grid gap-3 sm:grid-cols-3">
        {VOICE_REGIONS.map((region) => (
          <div key={region.value} className="space-y-2 rounded-2xl bg-surface p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-navy/55">{region.label}</p>
            {voices
              .filter((v) => v.region === region.value)
              .map((voice) => {
                const selected = value === voice.code;
                return (
                  <div key={voice.code} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={voice.label}
                      disabled={disabled}
                      onClick={() => onChange(voice.code)}
                      className={optionClass(selected)}
                    >
                      <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${selected ? "border-primary bg-primary text-white" : "border-navy/25"}`}>
                        {selected && <Check size={12} strokeWidth={3} />}
                      </span>
                      {GENDER_LABEL[voice.gender]}
                    </button>
                    {voice.sampleUrl && (
                      <button
                        type="button"
                        onClick={() => togglePlay(voice)}
                        aria-label={`${playing === voice.code ? "Dừng" : "Nghe thử"} ${voice.label}`}
                        title="Nghe thử"
                        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-secondary-dark transition hover:bg-secondary/10"
                      >
                        {playing === voice.code ? <Pause size={18} /> : <Play size={18} />}
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}

export default VoicePicker;
