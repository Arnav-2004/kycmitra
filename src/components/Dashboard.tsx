import React, { useEffect, useState } from "react";
import Sidebar from "./layout/Sidebar";
import DashboardOverview from "./dashboard/DashboardOverview";
import ChatInterface from "./chat/ChatInterface";
import DocumentManager from "./documents/DocumentManager";
import DocumentUpload from "./upload/DocumentUpload";
import AdminPanel from "./admin/AdminPanel";
import { DataViewer } from "./blockchain/DataViewer";
import { useAuth } from "@/context/AuthContext";
import BankOffers from "./offers/BankOffers";
import SettingsPanel from "./settings/SettingsPanel";
import FaceKyc from "./face/FaceKyc";
import VerifierKanban from "./admin/VerifierKanban";

const Dashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState("dashboard");
  const { user } = useAuth();

  // Sync with location hash (e.g., #upload from offers flow)
  useEffect(() => {
    const applyHash = () => {
      const h = window.location.hash.replace("#", "");
      if (h) setActiveTab(h);
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <DashboardOverview onTabChange={setActiveTab} />;
      case "chat":
        return <ChatInterface />;
      case "documents":
        return <DocumentManager />;
      case "upload":
        return <DocumentUpload />;
      case "blockchain":
        return <DataViewer />;
      case "offers":
        return <BankOffers />;
      case "admin":
        return user?.role === "admin" ? (
          <AdminPanel />
        ) : (
          <DashboardOverview onTabChange={setActiveTab} />
        );
      case "face":
        return <FaceKyc />;
      case "verifier":
        return user?.role === "admin" ? (
          <VerifierKanban />
        ) : (
          <DashboardOverview onTabChange={setActiveTab} />
        );
      case "settings":
        return <SettingsPanel />;
      default:
        return <DashboardOverview onTabChange={setActiveTab} />;
    }
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <div className="w-64 flex-shrink-0 border-r">
        <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full overflow-auto">{renderContent()}</div>
      </div>
    </div>
  );
};

export default Dashboard;
