"use client";
import Loading from "@/app/loading";
import { navigate,useRoute } from "@/lib/navigation";

import { useEffect,useState } from "react";
import { AdminLogin } from "./admin-login";
import { AdminShell } from "./admin-shell";
import { Dashboard } from "./dashboard";
import { ProductManager } from "./product-manager";
import { CategoryManager } from "./category-manager";
import { OrdersManager } from "./orders-manager";
import { SettingsForm } from "./settings-form";
import { useStore } from "@/lib/store";

export function AdminPanel() {
  const isAdmin = useStore((s) => s.isAdmin);
  const adminToken = useStore((s) => s.adminToken);

  const [ready,setReady]=useState(false);
  useEffect(()=>{
    let mounted=true;
    const expire=()=>useStore.getState().logoutAdmin();
    window.addEventListener("a3-expired",expire);
    fetch("/api/auth",{cache:"no-store"}).then(r=>r.json()).then(data=>{
      if(mounted && data.authenticated)useStore.getState().setAdmin("session");
      else if(mounted) expire();
    }).catch(()=>{if(mounted)expire()}).finally(()=>{if(mounted)setReady(true)});
    return ()=>{mounted=false; window.removeEventListener("a3-expired",expire)};
  },[]);
  const {parts,filters}=useRoute();
  const active=(parts[1]||"dashboard")+(filters.get("filter")?"/"+filters.get("filter"):"");
  const setActive=(dest:string)=>{
    const [tab,f]=dest.split("/");
    navigate("admin/"+tab+(f==="new"?"/edit/new":""),parts[2]==="menu",f&&f!=="new"?new URLSearchParams({filter:f}):undefined);
  };
  if (!ready) return <Loading/>;
  if (!isAdmin || !adminToken) return <AdminLogin />;
  const [section, filter] = active.split("/");
  // Authenticated: render admin shell with the active section
  const renderSection = () => {
    switch (section) {
      case "dashboard":
        return <Dashboard token={adminToken} onNavigate={setActive} />;
      case "products":
        return (
          <ProductManager
            key={active}
            initialFilter={filter}
            token={adminToken}
          />
        );
      case "categories":
        return <CategoryManager token={adminToken} />;
      case "orders":
        return (
          <OrdersManager
            key={active}
            initialStatus={filter}
            token={adminToken}
          />
        );
      case "settings":
        return <SettingsForm token={adminToken} />;
      default:
        return <Dashboard token={adminToken} onNavigate={setActive} />;
    }
  };

  return (
    <AdminShell active={section} onNavigate={setActive}>
      {renderSection()}
    </AdminShell>
  );
}

export default AdminPanel;
