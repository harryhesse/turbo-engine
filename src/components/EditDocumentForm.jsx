import React, { useEffect, useState } from "react";
import DropzoneControl from "./DropzoneControl";
import { supabase } from "../lib/supabaseClient";
import { updateWithFiles } from "../helpers/files";

const BUCKET = "user-files";
const TABLE = "documents";

export default function EditDocumentForm({ id }) {
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState([]); // Dropzone state
  const [initialFiles, setInitialFiles] = useState([]); // Original DB files

  useEffect(() => {
    (async () => {
      const { data: doc } = await supabase
        .from(TABLE)
        .select("*")
        .eq("id", id)
        .single();
      if (!doc) return;
      setTitle(doc.title);

      const { data: docFiles } = await supabase
        .from("files")
        .select("*")
        .eq("document_id", id)
        .is("deleted_at", null);

      const filesWithUrl = docFiles.map((f) => {
        const { data } = supabase.storage.from(BUCKET).getPublicUrl(f.path);
        return { ...f, url: data?.publicUrl || "" };
      });

      setFiles(filesWithUrl);
      setInitialFiles(filesWithUrl); // save original DB files
    })();
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const updatedFiles = await updateWithFiles({
        table: TABLE,
        bucket: BUCKET,
        id,
        fields: { title },
        initialFiles, // original DB files
        currentFiles: files, // Dropzone + newly added files
      });
      setFiles(updatedFiles);
      setInitialFiles(updatedFiles); // update original files
      alert("Document updated successfully!");
    } catch (err) {
      console.error(err);
      alert("Update failed.");
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>Edit Document</h2>
      <label>Title</label>
      <input value={title} onChange={(e) => setTitle(e.target.value)} />
      <DropzoneControl files={files} setFiles={setFiles} bucket={BUCKET} />
      <button type="submit">Save</button>
    </form>
  );
}
