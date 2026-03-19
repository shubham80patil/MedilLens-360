"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Bot, ClipboardList, FileText, Home, LogOut, Settings, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const sidebarItems = [
    {
        title: "Overview",
        href: "/dashboard",
        icon: Home,
    },
    {
        title: "Prescription Analysis",
        href: "/dashboard/prescription",
        icon: FileText,
    },
    {
        title: "Medical Reports",
        href: "/dashboard/reports",
        icon: ClipboardList,
    },
    {
        title: "Medical Assistant",
        href: "/dashboard/assistant",
        icon: Bot,
    },
    {
        title: "Profile & Settings",
        href: "/dashboard/settings",
        icon: Settings,
    },
];

export function Sidebar() {
    const pathname = usePathname();
    const { logout, email } = useAuth();

    return (
        <div className="flex h-screen w-64 flex-col border-r bg-card shadow-sm">
            <div className="flex h-16 items-center px-6 border-b">
                <ShieldCheck className="mr-2 h-6 w-6 text-primary" />
                <span className="text-lg font-bold tracking-tight text-foreground">
                    MediLens-360
                </span>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
                <nav className="space-y-1 px-3">
                    {sidebarItems.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                                    isActive
                                        ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                                        : "text-muted-foreground hover:bg-secondary hover:text-foreground hover:translate-x-0.5"
                                )}
                            >
                                <item.icon className={cn("h-5 w-5", isActive ? "text-primary-foreground" : "text-muted-foreground")} />
                                {item.title}
                            </Link>
                        );
                    })}
                </nav>
            </div>
            <div className="p-4 border-t space-y-2">
                {email && (
                    <p className="text-xs text-muted-foreground px-3 truncate" title={email}>
                        {email}
                    </p>
                )}
                <button
                    onClick={logout}
                    className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                >
                    <LogOut className="h-5 w-5" />
                    Sign Out
                </button>
            </div>
        </div>
    );
}
