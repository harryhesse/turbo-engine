import React, { useState } from "react";
import DropzoneControl from "./DropzoneControl";
import { insertWithFiles } from "../helpers/files";

const BUCKET = "user-files";
const TABLE = "documents";

export default function InsertDocumentForm() {
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await insertWithFiles({
        table: TABLE,
        bucket: BUCKET,
        fields: { title },
        files,
      });
      alert("Document created successfully!");
      setTitle("");
      setFiles([]);
    } catch (err) {
      console.error(err);
      alert("Insert failed.");
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>Create Document</h2>
      <label>Title</label>
      <input value={title} onChange={(e) => setTitle(e.target.value)} />
      <DropzoneControl files={files} setFiles={setFiles} bucket={BUCKET} />
      <button type="submit">Create</button>
    </form>
  );
}
