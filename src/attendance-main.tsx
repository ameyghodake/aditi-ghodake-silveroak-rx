import "./styles/tokens.css";
import React from "react";
import ReactDOM from "react-dom/client";
import AttendanceWorkspace from "./features/attendance/AttendanceWorkspace";

const root = document.getElementById("attendance-root");
if (!root) throw new Error("Attendance workspace root was not found.");

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <AttendanceWorkspace />
  </React.StrictMode>,
);
