"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { getToken, setToken, removeToken, getEmail, isLoggedIn as checkLoggedIn } from "@/lib/auth";
import { useRouter } from "next/navigation";

interface AuthContextType {
    isLoggedIn: boolean;
    email: string | null;
    login: (token: string, email: string) => void;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
    isLoggedIn: false,
    email: null,
    login: () => { },
    logout: () => { },
});

export function AuthProvider({ children }: { children: ReactNode }) {
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [email, setEmail] = useState<string | null>(null);
    const router = useRouter();

    useEffect(() => {
        // Hydrate from localStorage on mount
        if (checkLoggedIn()) {
            setIsLoggedIn(true);
            setEmail(getEmail());
        }
    }, []);

    const login = (token: string, emailVal: string) => {
        setToken(token, emailVal);
        setIsLoggedIn(true);
        setEmail(emailVal);
    };

    const logout = () => {
        removeToken();
        setIsLoggedIn(false);
        setEmail(null);
        // Clear persisted prescription data
        sessionStorage.removeItem("prescription_result");
        sessionStorage.removeItem("prescription_risk_data");
        router.push("/");
    };

    return (
        <AuthContext.Provider value={{ isLoggedIn, email, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
