import { useEffect, useRef, useState } from 'react';
import { Crop, RotateCcw, ZoomIn, ZoomOut, Move } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';

const ASPECT_OPTIONS = [
  { label: 'แบนเนอร์ (3:1)', value: 3 / 1 },
  { label: 'การ์ดกว้าง (12:5)', value: 12 / 5 },
  { label: 'ไวด์สกรีน (16:9)', value: 16 / 9 },
];

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export default function ImageCropperModal({
  open,
  imageSrc,
  onClose,
  onConfirm,
  loading = false,
  defaultAspect = 3 / 1,
}) {
  const boxRef = useRef(null);
  const imgRef = useRef(null);
  const dragRef = useRef(null);

  const [aspect, setAspect] = useState(defaultAspect);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [boxWidth, setBoxWidth] = useState(560);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [imgError, setImgError] = useState(false);

  // รีเซ็ตค่าทุกครั้งที่เปิดรูปใหม่
  useEffect(() => {
    if (open) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setNatural({ w: 0, h: 0 });
      setImgError(false);
    }
  }, [open, imageSrc]);

  // วัดความกว้างกรอบครอปจริงบนหน้าจอ
  useEffect(() => {
    if (!open) return undefined;
    const measure = () => {
      if (boxRef.current) {
        setBoxWidth(boxRef.current.clientWidth || 560);
      }
    };
    measure();
    const timer = setTimeout(measure, 50);
    window.addEventListener('resize', measure);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', measure);
    };
  }, [open, aspect]);

  const boxHeight = boxWidth / aspect;
  const ready = natural.w > 0 && natural.h > 0 && boxWidth > 0;
  const baseScale = ready ? Math.max(boxWidth / natural.w, boxHeight / natural.h) : 1;
  const scale = baseScale * zoom;
  const dispW = natural.w * scale;
  const dispH = natural.h * scale;
  const maxPanX = Math.max(0, (dispW - boxWidth) / 2);
  const maxPanY = Math.max(0, (dispH - boxHeight) / 2);

  const clampedX = clamp(pan.x, -maxPanX, maxPanX);
  const clampedY = clamp(pan.y, -maxPanY, maxPanY);

  const onPointerDown = (e) => {
    if (!ready || loading) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: clampedX,
      origY: clampedY,
    };
    setDragging(true);
  };

  const onPointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan({
      x: clamp(dragRef.current.origX + dx, -maxPanX, maxPanX),
      y: clamp(dragRef.current.origY + dy, -maxPanY, maxPanY),
    });
  };

  const onPointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const onWheel = (e) => {
    if (!ready || loading) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((z) => clamp(Number((z + delta).toFixed(2)), 1, 3));
  };

  const handleConfirm = async () => {
    if (!ready || !imgRef.current) return;
    const imgLeft = (boxWidth - dispW) / 2 + clampedX;
    const imgTop = (boxHeight - dispH) / 2 + clampedY;

    const sx = Math.max(0, (0 - imgLeft) / scale);
    const sy = Math.max(0, (0 - imgTop) / scale);
    const sw = Math.min(natural.w - sx, boxWidth / scale);
    const sh = Math.min(natural.h - sy, boxHeight / scale);

    const outW = 1600;
    const outH = Math.round(outW / aspect);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(imgRef.current, sx, sy, sw, sh, 0, 0, outW, outH);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const croppedFile = new File([blob], `poster_${Date.now()}.jpg`, { type: 'image/jpeg' });
        onConfirm(croppedFile);
      },
      'image/jpeg',
      0.92,
    );
  };

  return (
    <Modal open={open} onClose={loading ? undefined : onClose} title="ครอปและจัดตำแหน่งรูปโปสเตอร์" wide>
      <div className="space-y-4">
        {/* แถบเลือกสัดส่วน */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {ASPECT_OPTIONS.map((opt) => {
              const active = Math.abs(aspect - opt.value) < 0.01;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setAspect(opt.value)}
                  disabled={loading}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all btn-press ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                      : 'bg-bg text-ink/70 hover:bg-cobalt/10 hover:text-cobalt'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-ink/55">
            <Move className="w-3.5 h-3.5 text-cobalt" /> ลากรูปเพื่อจัดตำแหน่งได้
          </span>
        </div>

        {/* กรอบครอป */}
        <div
          ref={boxRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          style={{ aspectRatio: `${aspect}` }}
          className={`relative w-full rounded-2xl overflow-hidden bg-slate-900 border-2 border-cobalt/35 select-none touch-none shadow-inner ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {imageSrc && !imgError ? (
            <img
              ref={imgRef}
              src={imageSrc}
              alt="ตัวอย่างครอป"
              crossOrigin="anonymous"
              draggable={false}
              onLoad={(e) => {
                setNatural({
                  w: e.currentTarget.naturalWidth,
                  h: e.currentTarget.naturalHeight,
                });
                if (boxRef.current) {
                  setBoxWidth(boxRef.current.clientWidth || 560);
                }
              }}
              onError={() => setImgError(true)}
              style={
                ready
                  ? {
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: `${dispW}px`,
                      height: `${dispH}px`,
                      maxWidth: 'none',
                      transform: `translate3d(${(boxWidth - dispW) / 2 + clampedX}px, ${(boxHeight - dispH) / 2 + clampedY}px, 0)`,
                      willChange: 'transform',
                    }
                  : { opacity: 0 }
              }
            />
          ) : imgError ? (
            <div className="absolute inset-0 flex items-center justify-center text-white/70 text-sm px-4 text-center">
              ไม่สามารถโหลดรูปภาพนี้เพื่อครอปซ้ำได้ กรุณาเลือกไฟล์รูปใหม่จากเครื่อง
            </div>
          ) : null}

          {/* เส้นตารางช่วยกะระยะ (Rule of thirds) */}
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className={`border-white/25 ${idx % 3 !== 2 ? 'border-r' : ''} ${idx < 6 ? 'border-b' : ''}`}
              />
            ))}
          </div>
        </div>

        {/* แถบซูม */}
        <div className="flex items-center gap-3 bg-bg/70 border border-line/80 rounded-xl px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => setZoom((z) => clamp(Number((z - 0.1).toFixed(2)), 1, 3))}
            disabled={loading || zoom <= 1}
            aria-label="ซูมออก"
            className="p-1.5 rounded-lg hover:bg-white text-ink/70 disabled:opacity-40"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            type="range"
            min="1"
            max="3"
            step="0.02"
            value={zoom}
            disabled={loading}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label="ระดับการซูม"
            className="flex-1 accent-cobalt cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setZoom((z) => clamp(Number((z + 0.1).toFixed(2)), 1, 3))}
            disabled={loading || zoom >= 3}
            aria-label="ซูมเข้า"
            className="p-1.5 rounded-lg hover:bg-white text-ink/70 disabled:opacity-40"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold text-ink/65 w-11 text-right">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            disabled={loading}
            className="inline-flex items-center gap-1 text-xs font-semibold text-cobalt hover:bg-cobalt/10 rounded-lg px-2.5 py-1.5 transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" /> รีเซ็ต
          </button>
        </div>

        {/* ปุ่มยืนยัน */}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            ยกเลิก
          </Button>
          <Button onClick={handleConfirm} loading={loading} disabled={!ready || imgError}>
            <Crop className="w-4 h-4" /> ครอปและใช้รูปนี้
          </Button>
        </div>
      </div>
    </Modal>
  );
}
