import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import CloudApp from "./CloudApp";
import { ConvexReactClient } from "convex/react";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { api } from "../convex/_generated/api";
import "./styles.css";
const url=import.meta.env.VITE_CONVEX_URL;
const client=url?new ConvexReactClient(url):null;
createRoot(document.getElementById("root")!).render(<React.StrictMode>{client?<ConvexAuthProvider client={client} api={{refreshSession:api.auth.refreshSession,signOut:api.auth.signOut,isAuthenticated:api.auth.isAuthenticated}}><CloudApp/></ConvexAuthProvider>:<App/>}</React.StrictMode>);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("/sw.js").catch(() => {}),
  );
