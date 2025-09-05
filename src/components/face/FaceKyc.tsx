import React, { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Camera,
  CheckCircle2,
  CircleStop,
  Upload,
  ZoomIn,
  Video as VideoIcon,
  PlayCircle,
  Square,
} from "lucide-react";
import { useKyc } from "@/context/KycContext";

type Matched = {
  confidence: number; // 0..1
  label: "Green" | "Yellow" | "Red";
  color: string; // tailwind color class
};

// Simpler, robust similarity: blur + brightness/contrast normalization + mean-abs-diff
function compareImages(
  a: HTMLImageElement | HTMLCanvasElement,
  b: HTMLImageElement | HTMLCanvasElement
): number {
  const size = 48;
  const drawFit = (src: HTMLImageElement | HTMLCanvasElement) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    // letterbox-fit into square
    const sw =
      (src as HTMLImageElement).naturalWidth ||
      (src as HTMLCanvasElement).width;
    const sh =
      (src as HTMLImageElement).naturalHeight ||
      (src as HTMLCanvasElement).height;
    const sAspect = sw / sh;
    let dw = size,
      dh = size,
      dx = 0,
      dy = 0;
    if (sAspect > 1) {
      dh = Math.round(size / sAspect);
      dy = Math.floor((size - dh) / 2);
    } else if (sAspect < 1) {
      dw = Math.round(size * sAspect);
      dx = Math.floor((size - dw) / 2);
    }
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(src as any, 0, 0, sw, sh, dx, dy, dw, dh);
    return c;
  };

  const toGray = (c: HTMLCanvasElement) => {
    const d = c.getContext("2d")!.getImageData(0, 0, size, size);
    const arr = d.data;
    const g = new Float32Array(size * size);
    for (let i = 0, j = 0; i < arr.length; i += 4, j++) {
      g[j] = 0.299 * arr[i] + 0.587 * arr[i + 1] + 0.114 * arr[i + 2];
    }
    return g;
  };

  const boxBlur = (g: Float32Array) => {
    const out = new Float32Array(g.length);
    const idx = (x: number, y: number) => y * size + x;
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) s += g[idx(x + dx, y + dy)];
        }
        out[idx(x, y)] = s / 9;
      }
    }
    return out;
  };

  const matchBrightnessContrast = (a: Float32Array, b: Float32Array) => {
    // adjust b to match a's mean/std
    let meanA = 0,
      meanB = 0;
    for (let i = 0; i < a.length; i++) {
      meanA += a[i];
      meanB += b[i];
    }
    meanA /= a.length;
    meanB /= b.length;
    let varA = 0,
      varB = 0;
    for (let i = 0; i < a.length; i++) {
      varA += (a[i] - meanA) * (a[i] - meanA);
      varB += (b[i] - meanB) * (b[i] - meanB);
    }
    const stdA = Math.sqrt(varA / a.length) || 1;
    const stdB = Math.sqrt(varB / b.length) || 1;
    const outB = new Float32Array(b.length);
    for (let i = 0; i < b.length; i++) {
      outB[i] = (b[i] - meanB) * (stdA / stdB) + meanA;
    }
    return { a, b: outB };
  };

  const ca = drawFit(a);
  const cb = drawFit(b);
  let ga = toGray(ca);
  let gb = toGray(cb);
  ga = boxBlur(ga);
  gb = boxBlur(gb);
  const { a: gaa, b: gbb } = matchBrightnessContrast(ga, gb);

  // Mean absolute difference -> score
  let mad = 0;
  for (let i = 0; i < gaa.length; i++) mad += Math.abs(gaa[i] - gbb[i]);
  mad /= gaa.length;
  let score = 1 - mad / 255;
  // gentle boost to clear matches
  score = Math.max(0, Math.min(1, Math.pow(score, 0.95)));
  return score;
}

function mapConfidence(conf: number): Matched {
  if (conf >= 0.8)
    return { confidence: conf, label: "Green", color: "text-accent" };
  if (conf >= 0.6)
    return { confidence: conf, label: "Yellow", color: "text-warning" };
  return { confidence: conf, label: "Red", color: "text-destructive" };
}

const FaceKyc: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const snapRef = useRef<HTMLCanvasElement>(null);
  const idImgRef = useRef<HTMLImageElement>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement>(null);
  const [streaming, setStreaming] = useState(false);
  const [captured, setCaptured] = useState<string | null>(null);
  const [idPreview, setIdPreview] = useState<string | null>(null);
  const [idFileMeta, setIdFileMeta] = useState<{
    name: string;
    type: string;
  } | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [result, setResult] = useState<Matched | null>(null);
  const [selection, setSelection] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const { toast } = useToast();
  const { addRecord, updateLastYellow } = useKyc();

  // Video KYC state
  const [isRecording, setIsRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const frameTimerRef = useRef<number | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoBestConf, setVideoBestConf] = useState<number>(0);
  const [videoResult, setVideoResult] = useState<Matched | null>(null);
  const [videoStep, setVideoStep] = useState<number>(-1); // -1 idle, 0 left, 1 right, 2 blink
  const stepTimeoutsRef = useRef<number[]>([]);
  const instructions = ["Look left", "Look right", "Blink twice"];
  // Refs to avoid stale state in async callbacks
  const bestConfRef = useRef<number>(0);
  const selfieRef = useRef<string | null>(null);
  const idPreviewRef = useRef<string | null>(null);
  const idMetaRef = useRef<{ name: string; type: string } | null>(null);

  // Start/stop camera
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      const v = videoRef.current!;
      v.srcObject = stream as any;
      await v.play();
      setStreaming(true);
    } catch (e) {
      toast({
        title: "Camera access denied",
        description: "Please allow camera permissions.",
        variant: "destructive",
      });
    }
  };

  const stopCamera = () => {
    const v = videoRef.current;
    const stream = v?.srcObject as MediaStream | undefined;
    stream?.getTracks().forEach((t) => t.stop());
    if (v) v.srcObject = null;
    setStreaming(false);
  };

  const capturePhoto = () => {
    const v = videoRef.current;
    const c = snapRef.current;
    if (!v || !c) return;
    const w = v.videoWidth || 640;
    const h = v.videoHeight || 480;
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(v, 0, 0, w, h);
    const dataUrl = c.toDataURL("image/jpeg", 0.92);
    setCaptured(dataUrl);
    selfieRef.current = dataUrl;
  };

  const onIdUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast({ title: "Please upload an image of the ID/document" });
      return;
    }
    const url = URL.createObjectURL(f);
    setIdPreview(url);
    setIdFileMeta({ name: f.name, type: f.type });
    idPreviewRef.current = url;
    idMetaRef.current = { name: f.name, type: f.type };
    setResult(null);
  };

  // Simple mouse-drag selection over ID image
  const imgContainerRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<boolean>(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(
    null
  );

  const onMouseDown = (e: React.MouseEvent) => {
    if (!idImgRef.current) return;
    setDragging(true);
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    setStartPoint({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !startPoint) return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const x = Math.min(Math.max(e.clientX - rect.left, 0), rect.width);
    const y = Math.min(Math.max(e.clientY - rect.top, 0), rect.height);
    const w = Math.abs(x - startPoint.x);
    const h = Math.abs(y - startPoint.y);
    const sx = Math.min(x, startPoint.x);
    const sy = Math.min(y, startPoint.y);
    setSelection({ x: sx, y: sy, w, h });
  };
  const onMouseUp = () => setDragging(false);

  // Prepare the crop canvas from the selected region or full ID image
  const updateCropCanvas = () => {
    if (!idImgRef.current || !cropCanvasRef.current) return false;
    const idImg = idImgRef.current;
    const cropCanvas = cropCanvasRef.current;
    const scaleX = idImg.naturalWidth / idImg.width;
    const scaleY = idImg.naturalHeight / idImg.height;
    const sx = Math.max(0, Math.round((selection?.x ?? 0) * scaleX));
    const sy = Math.max(0, Math.round((selection?.y ?? 0) * scaleY));
    const sw =
      Math.round(((selection?.w ?? idImg.width) || idImg.width) * scaleX) ||
      idImg.naturalWidth;
    const sh =
      Math.round(((selection?.h ?? idImg.height) || idImg.height) * scaleY) ||
      idImg.naturalHeight;
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const ccx = cropCanvas.getContext("2d")!;
    ccx.drawImage(idImg, sx, sy, sw, sh, 0, 0, sw, sh);
    return true;
  };

  // Start a short video KYC recording, sample frames and compare to ID crop
  const startVideoKyc = async () => {
    try {
      if (!streaming) {
        await startCamera();
      }
      if (!videoRef.current) return;
      if (!idPreview || !cropCanvasRef.current || !idImgRef.current) {
        toast({ title: "Upload ID and select face first" });
        return;
      }
      // ensure crop is up to date
      updateCropCanvas();
      setVideoUrl(null);
      setVideoBestConf(0);
      bestConfRef.current = 0;
      setVideoResult(null);
      setVideoStep(0);

      const stream = videoRef.current.srcObject as MediaStream;
      const preferred = "video/webm;codecs=vp9";
      const mimeType = (window as any).MediaRecorder?.isTypeSupported?.(
        preferred
      )
        ? preferred
        : undefined;
      const rec = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : (undefined as any)
      );
      recorderRef.current = rec;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        setVideoUrl(url);
        // Persist best confidence and attach media URLs when final URL is available
        const best = bestConfRef.current || 0;
        if (best > 0) {
          const mapped = mapConfidence(best);
          setVideoResult(mapped);
          const ok = updateLastYellow({
            confidence: best,
            status: mapped.label.toLowerCase() as any,
            name: "KYC Match (Video)",
            videoUrl: url,
            docUrl: idPreviewRef.current || undefined,
            selfieUrl: selfieRef.current || undefined,
            docName: idMetaRef.current?.name,
            mimeType: idMetaRef.current?.type,
          });
          if (!ok) {
            addRecord({
              confidence: best,
              status: mapped.label.toLowerCase() as any,
              name: "Video KYC",
              videoUrl: url,
              docUrl: idPreviewRef.current || undefined,
              selfieUrl: selfieRef.current || undefined,
              docName: idMetaRef.current?.name,
              mimeType: idMetaRef.current?.type,
            });
          }
        } else {
          // No confidence computed but still attach video for review
          updateLastYellow({
            confidence: 0,
            status: "yellow",
            name: "KYC Match (Video)",
            videoUrl: url,
            docUrl: idPreviewRef.current || undefined,
            selfieUrl: selfieRef.current || undefined,
            docName: idMetaRef.current?.name,
            mimeType: idMetaRef.current?.type,
          });
        }
      };

      // Sample frames every 500ms and compute similarity against crop
      const c = document.createElement("canvas");
      const sample = () => {
        const v = videoRef.current!;
        const w = v.videoWidth || 640;
        const h = v.videoHeight || 480;
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(v, 0, 0, w, h);
        const conf = compareImages(c, cropCanvasRef.current!);
        setVideoBestConf((prev) => {
          const next = conf > prev ? conf : prev;
          bestConfRef.current = next;
          return next;
        });
      };

      rec.start();
      setIsRecording(true);
      // run sampling interval
      frameTimerRef.current = window.setInterval(sample, 500);
      // Guided steps: 3 seconds each (≈9s total)
      const stepMs = 3000;
      // clear any previous timeouts
      stepTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
      stepTimeoutsRef.current = [];
      stepTimeoutsRef.current.push(
        window.setTimeout(() => setVideoStep(1), stepMs),
        window.setTimeout(() => setVideoStep(2), stepMs * 2),
        window.setTimeout(() => stopVideoKyc(), stepMs * 3)
      );
    } catch (e) {
      toast({ title: "Video KYC failed to start" });
    }
  };

  const stopVideoKyc = () => {
    if (frameTimerRef.current) {
      window.clearInterval(frameTimerRef.current);
      frameTimerRef.current = null;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    setIsRecording(false);
    // clear timers and reset step
    stepTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    stepTimeoutsRef.current = [];
    setVideoStep(-1);

    // Record persistence handled in onstop where URL is available
  };

  const matchFaces = async () => {
    if (!captured || !idPreview || !idImgRef.current) {
      toast({ title: "Capture selfie and upload document image first" });
      return;
    }
    setProgress(5);

    // Build selfie image element
    const selfie = new Image();
    selfie.src = captured;
    await new Promise((res) => (selfie.onload = () => res(null)));
    setProgress(25);

    // Build crop from ID image or take full image
    const ok = updateCropCanvas();
    if (!ok) return;
    setProgress(55);

    // Compare
    const conf = compareImages(selfie, cropCanvasRef.current!);
    setProgress(85);

    const mapped = mapConfidence(conf);
    setResult(mapped);
    addRecord({
      confidence: conf,
      status: mapped.label.toLowerCase() as any,
      name: "KYC Match",
      docUrl: idPreview || undefined,
      selfieUrl: captured || undefined,
      docName: idFileMeta?.name,
      mimeType: idFileMeta?.type,
    });
    setProgress(100);
  };

  useEffect(() => {
    return () => {
      if (frameTimerRef.current) {
        window.clearInterval(frameTimerRef.current);
        frameTimerRef.current = null;
      }
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") rec.stop();
      stopCamera();
    };
  }, []);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Face KYC</h1>
        <p className="text-muted-foreground mt-1">
          Capture a selfie, upload your ID image, draw a box around the face on
          the ID, and we’ll compute a simple confidence score.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Camera className="h-5 w-5 mr-2" />
              Selfie Camera
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
                playsInline
                muted
              ></video>
            </div>
            <div className="flex gap-2">
              {!streaming ? (
                <Button onClick={startCamera}>
                  <Camera className="h-4 w-4 mr-2" />
                  Start Camera
                </Button>
              ) : (
                <>
                  <Button onClick={capturePhoto} variant="default">
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Capture
                  </Button>
                  <Button onClick={stopCamera} variant="outline">
                    <CircleStop className="h-4 w-4 mr-2" />
                    Stop
                  </Button>
                </>
              )}
            </div>
            {captured && (
              <div>
                <Label className="text-sm">Captured Selfie</Label>
                <img
                  src={captured}
                  alt="selfie"
                  className="mt-2 rounded-md border max-h-64"
                />
              </div>
            )}
            <canvas ref={snapRef} className="hidden" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Upload className="h-5 w-5 mr-2" />
              Document Face
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input type="file" accept="image/*" onChange={onIdUpload} />
            {idPreview && (
              <div>
                <Label className="text-sm flex items-center">
                  <ZoomIn className="h-4 w-4 mr-2" />
                  Draw a box over the face
                </Label>
                <div
                  ref={imgContainerRef}
                  className="relative mt-2 inline-block border rounded-md overflow-hidden max-h-80"
                  onMouseDown={onMouseDown}
                  onMouseMove={onMouseMove}
                  onMouseUp={onMouseUp}
                >
                  <img
                    ref={idImgRef}
                    src={idPreview}
                    alt="id"
                    className="block max-h-80"
                  />
                  {selection && (
                    <div
                      className="absolute border-2 border-primary/80 bg-primary/10"
                      style={{
                        left: selection.x,
                        top: selection.y,
                        width: selection.w,
                        height: selection.h,
                      }}
                    />
                  )}
                </div>
              </div>
            )}
            <canvas ref={cropCanvasRef} className="hidden" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Match</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button onClick={matchFaces} disabled={!captured || !idPreview}>
            Compute Confidence
          </Button>
          <Progress value={progress} />
          {result && (
            <div className="flex items-center gap-3">
              <Badge className={result.color}>{result.label}</Badge>
              <div className="text-sm">
                Confidence: {(result.confidence * 100).toFixed(1)}%
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {result?.label === "Yellow" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <VideoIcon className="h-5 w-5 mr-2" />
              Video KYC
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Your match is close. Record a short video liveness check: look
              left, look right, then blink twice. We’ll auto-sample frames to
              improve confidence.
            </p>
            <div className="flex gap-2">
              {!isRecording ? (
                <Button onClick={startVideoKyc} variant="default">
                  <PlayCircle className="h-4 w-4 mr-2" /> Start Video KYC
                </Button>
              ) : (
                <Button onClick={stopVideoKyc} variant="destructive">
                  <Square className="h-4 w-4 mr-2" /> Stop
                </Button>
              )}
            </div>
            {isRecording && (
              <div className="p-3 rounded-md border bg-muted/40">
                <div className="text-sm font-medium">Follow prompts:</div>
                <ul className="list-disc list-inside text-sm mt-2 text-muted-foreground">
                  {instructions.map((text, idx) => (
                    <li
                      key={idx}
                      className={
                        idx === videoStep ? "text-foreground font-medium" : ""
                      }
                    >
                      Step {idx + 1}: {text}
                      {idx === videoStep && <span className="ml-2">(now)</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="text-sm">
              Best confidence so far: {Math.round(videoBestConf * 100)}%
            </div>
            {videoUrl && (
              <div>
                <Label className="text-sm">Recorded Preview</Label>
                <video
                  src={videoUrl}
                  controls
                  className="mt-2 rounded-md border max-h-64"
                />
              </div>
            )}
            {videoResult && (
              <div className="flex items-center gap-3">
                <Badge className={videoResult.color}>{videoResult.label}</Badge>
                <div className="text-sm">
                  Confidence: {(videoResult.confidence * 100).toFixed(1)}%
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default FaceKyc;
