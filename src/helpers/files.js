import { supabase } from "../lib/supabaseClient";

// Upload single tmp file
export async function uploadFileTmp(bucket, file) {
  const tmpPath = `tmp/${crypto.randomUUID()}-${file.name}`;
  const { error } = await supabase.storage.from(bucket).upload(tmpPath, file);
  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(tmpPath);

  return {
    path: tmpPath,
    name: file.name,
    size: file.size,
    tmp: true,
    url: data?.publicUrl || "",
  };
}

// Upload multiple tmp files
export async function uploadFilesTmp(bucket, files) {
  const uploaded = [];
  for (const file of files) {
    uploaded.push(await uploadFileTmp(bucket, file));
  }
  return uploaded;
}

// Remove files from storage
export async function removeFiles(bucket, paths) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (error) throw error;
}

// Move tmp → final folder
export async function moveFilesToFinal(bucket, files, finalFolder = "") {
  const moved = [];
  for (const file of files) {
    if (!file.tmp) {
      moved.push(file);
      continue;
    }
    const fileName = file.path.split("/").pop();
    const finalPath = finalFolder ? `${finalFolder}/${fileName}` : fileName;

    const { error: moveError } = await supabase.storage
      .from(bucket)
      .move(file.path, finalPath);
    if (moveError) throw moveError;

    const { data } = supabase.storage.from(bucket).getPublicUrl(finalPath);

    moved.push({
      path: finalPath,
      name: file.name,
      size: file.size,
      tmp: false,
      url: data?.publicUrl || "",
    });
  }
  return moved;
}

// Insert document + files
export async function insertWithFiles({ table, bucket, fields, files }) {
  const finalFiles = await moveFilesToFinal(bucket, files, table);

  const { data: doc, error: docError } = await supabase
    .from(table)
    .insert({ ...fields, deleted_at: null })
    .select()
    .single();
  if (docError) throw docError;

  const filesToInsert = finalFiles.map((f) => ({
    document_id: doc.id,
    path: f.path,
    name: f.name,
    size: f.size,
    tmp: false,
    deleted_at: null,
  }));

  const { error: fileError } = await supabase
    .from("files")
    .insert(filesToInsert);
  if (fileError) throw fileError;

  return { ...doc, files: filesToInsert };
}

// Update document + sync files
export async function updateWithFiles({
  table,
  id,
  bucket,
  fields,
  initialFiles,
  currentFiles,
}) {
  const added = currentFiles.filter((f) => f.tmp);
  const kept = currentFiles.filter(
    (f) => !f.tmp && initialFiles.some((i) => i.path === f.path)
  );
  const removed = initialFiles.filter(
    (f) => !currentFiles.some((c) => c.path === f.path)
  );

  const movedAdded = await moveFilesToFinal(bucket, added, table);
  const finalFiles = [...kept, ...movedAdded];

  const { error: docError } = await supabase
    .from(table)
    .update({ ...fields })
    .eq("id", id);
  if (docError) throw docError;

  if (movedAdded.length > 0) {
    const filesToInsert = movedAdded.map((f) => ({
      document_id: id,
      path: f.path,
      name: f.name,
      size: f.size,
      tmp: false,
      deleted_at: null,
    }));
    const { error: fileInsertError } = await supabase
      .from("files")
      .insert(filesToInsert);
    if (fileInsertError) throw fileInsertError;
  }

  for (const file of removed) {
    await supabase
      .from("files")
      .update({ deleted_at: new Date().toISOString() })
      .eq("path", file.path);
    await removeFiles(bucket, [file.path]);
  }

  return finalFiles;
}

// Soft-delete document + files
export async function softDeleteDocument({ table, bucket, doc }) {
  await supabase
    .from(table)
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", doc.id);

  const { data: files } = await supabase
    .from("files")
    .select("*")
    .eq("document_id", doc.id)
    .is("deleted_at", null);

  for (const file of files) {
    await supabase
      .from("files")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", file.id);
    await removeFiles(bucket, [file.path]);
  }

  return true;
}
