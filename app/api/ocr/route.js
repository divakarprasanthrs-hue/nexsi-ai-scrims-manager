export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request) {
  const worker = process.env.OCR_WORKER_URL;
  if (!worker) return Response.json({error:'OCR worker is not configured'}, {status:503});
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File) || !file.type.startsWith('image/') || file.size > 12*1024*1024)
      return Response.json({error:'Provide an image up to 12 MB'}, {status:400});
    const response = await fetch(worker.replace(/\/$/,'')+'/api/ocr', {method:'POST',body:form,signal:AbortSignal.timeout(55000)});
    return Response.json(await response.json(),{status:response.status});
  } catch {return Response.json({error:'OCR processing unavailable'}, {status:502});}
}
