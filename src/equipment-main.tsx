import "./styles/tokens.css";
import React from "react";
import ReactDOM from "react-dom/client";
import EquipmentWorkspace from "./features/equipment/EquipmentWorkspace";

const root = document.getElementById("equipment-root");
if (!root) throw new Error("Equipment workspace root was not found.");

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <EquipmentWorkspace />
  </React.StrictMode>,
);
