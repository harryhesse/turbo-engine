import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { softDeleteDocument } from "../helpers/files";

const BUCKET = "user-files";
const TABLE = "documents";

export default function DocumentList() {
  const [docs, setDocs] = useState([]);

  const fetchDocs = async () => {
    const { data, error } = await supabase
      .from(TABLE)
      .select("*")
      .is("deleted_at", null);
    if (error) return console.error(error);
    setDocs(data);
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  const handleDelete = async (doc) => {
    if (!confirm("Are you sure?")) return;
    try {
      await softDeleteDocument({ table: TABLE, bucket: BUCKET, doc });
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      alert("Document deleted!");
    } catch {
      alert("Delete failed.");
    }
  };

  return (
    <div>
      <h2>Documents</h2>
      {docs.length === 0 && <p>No documents found.</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {docs.map((doc) => (
          <li
            key={doc.id}
            style={{
              border: "1px solid #ddd",
              padding: "12px",
              marginBottom: "8px",
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>{doc.title}</span>
            <div>
              <button
                onClick={() => (window.location.href = `/edit/${doc.id}`)}
              >
                Edit
              </button>
              <button onClick={() => handleDelete(doc)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
