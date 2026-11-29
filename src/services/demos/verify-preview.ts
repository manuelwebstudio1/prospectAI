import { getPublicDemo } from "@/services/workspace/repository";

export async function verifyDemoPreview(demoId: string): Promise<{
  live: boolean;
  error: string | null;
  previewPath: string;
}> {
  const previewPath = `/d/${demoId}`;
  const demo = await getPublicDemo(demoId);
  if (!demo) {
    return { live: false, error: "Preview was not found.", previewPath };
  }
  if (demo.status === "expired") {
    return { live: false, error: "Preview has expired.", previewPath: demo.preview_path };
  }
  return { live: true, error: null, previewPath: demo.preview_path };
}
