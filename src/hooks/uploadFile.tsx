import { uploadFile as uploadFileApi, fileUrlUpdate } from "../services/services";

// Legacy helper updated to reference existing services exports.
export const uploadFile = async (file: File | Blob) => {
  try {
    const uploadRes = await uploadFileApi(file);
    const fileUrl = uploadRes.data?.data?.[0]?.src;
    await fileUrlUpdate({ type: "photo", fileUrl });
    return uploadRes.data;
  } catch (error: unknown) {
    const err = error as { response?: { data?: unknown }; message?: string };
    console.error("Upload failed:", err?.response?.data || err?.message);
    throw error;
  }
};
