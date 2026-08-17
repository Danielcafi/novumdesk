import { ReactNode, useState } from "react";
import Sidebar from "./sidebar";
import Topbar from "./topbar";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";
import AuthGuard from "../auth/AuthGuard"

interface MainLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  onCreateTicket?: () => void;
}

export default function MainLayout({ 
  children, 
  title, 
  subtitle, 
  onCreateTicket 
}: MainLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AuthGuard>
      <div className="min-h-screen flex bg-background">
        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div 
            className="fixed inset-0 z-40 bg-black bg-opacity-50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        
        {/* Sidebar */}
        <div className={`
          fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border flex flex-col
          transform transition-transform duration-300 ease-in-out
          lg:translate-x-0 lg:static lg:inset-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}>
          <Sidebar onClose={() => setSidebarOpen(false)} />
        </div>
        
        {/* Main content */}
        <main className="flex-1 flex flex-col lg:ml-0">
          {/* Mobile header with hamburger menu */}
          <div className="lg:hidden bg-card border-b border-border px-4 py-3 flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(true)}
              className="p-2"
            >
              <Menu className="w-5 h-5" />
            </Button>
            <h1 className="text-lg font-semibold text-card-foreground">Novumdesk</h1>
            <div className="w-9" /> {/* Spacer for centering */}
          </div>
          
          <Topbar 
            title={title} 
            subtitle={subtitle} 
            onCreateTicket={onCreateTicket} 
          />
          {children}
        </main>
      </div>
    </AuthGuard>
  );
}
