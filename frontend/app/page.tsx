"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ShieldCheck, X, Eye, EyeOff, AlertTriangle } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { API } from "@/lib/api";

type ModalType = "login" | "register" | null;

export default function Home() {
  const [modal, setModal] = useState<ModalType>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const router = useRouter();
  const { login } = useAuth();

  const openModal = (type: ModalType) => {
    setModal(type);
    setEmail("");
    setPassword("");
    setErrorMsg("");
    setShowPassword(false);
  };

  const closeModal = () => {
    setModal(null);
    setEmail("");
    setPassword("");
    setErrorMsg("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg("");

    const endpoint = modal === "register" ? "/auth/register" : "/auth/login";

    try {
      const res = await fetch(`${API}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.detail || "Something went wrong. Please try again.");
        return;
      }

      login(data.access_token, data.email);
      closeModal();
      router.push("/dashboard");
    } catch (err) {
      setErrorMsg("Cannot connect to server. Please ensure the backend is running.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat relative font-sans"
      style={{ backgroundImage: "url('/assets/Gemini_Generated_Image_2.png')" }}
    >
      {/* Centered actions over the background image */}
      <div className="absolute inset-x-0 top-[51%] md:top-[59%] flex justify-center items-center gap-4 px-4 z-20">
        <Button
          size="lg"
          className="h-12 md:h-14 px-8 text-base md:text-lg rounded-full shadow-lg transition-all hover:scale-105 text-white"
          onClick={() => openModal("register")}
          style={{ backgroundColor: "rgb(3, 78, 108)" }}
        >
          Register <ArrowRight className="ml-2 h-5 w-5" />
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="h-12 md:h-14 px-8 text-base md:text-lg rounded-full bg-transparent border-slate-800 text-slate-900 hover:bg-black/5"
          onClick={() => openModal("login")}
        >
          Login
        </Button>
      </div>

      {/* Auth Modal */}
      <AnimatePresence>
        {modal && (
          <motion.div
            key="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
            onClick={closeModal}
          >
            <motion.div
              key="modal-card"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-background rounded-2xl border shadow-2xl p-8 relative">
                {/* Close button */}
                <button
                  onClick={closeModal}
                  className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-secondary"
                >
                  <X className="h-5 w-5" />
                </button>

                {/* Logo */}
                <div className="flex items-center gap-2 mb-6">
                  <div className="h-8 w-8 bg-primary rounded-lg flex items-center justify-center shadow-lg shadow-primary/20">
                    <ShieldCheck className="text-primary-foreground h-5 w-5" />
                  </div>
                  <span className="font-bold text-lg">MediLens-360</span>
                </div>

                <h2 className="text-2xl font-bold mb-1">
                  {modal === "login" ? "Welcome back" : "Create an account"}
                </h2>
                <p className="text-muted-foreground text-sm mb-6">
                  {modal === "login"
                    ? "Enter your credentials to access your dashboard."
                    : "Register to start analyzing prescriptions securely."}
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1.5">Email</label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1.5">Password</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        autoComplete={modal === "register" ? "new-password" : "current-password"}
                        placeholder={modal === "register" ? "At least 6 characters" : "Enter your password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="flex items-start gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive text-sm">
                      <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                      {errorMsg}
                    </div>
                  )}

                  <Button type="submit" className="w-full h-11" disabled={isLoading}>
                    {isLoading
                      ? modal === "login" ? "Logging in..." : "Creating account..."
                      : modal === "login" ? "Login" : "Create Account"}
                  </Button>
                </form>

                <p className="text-center text-sm text-muted-foreground mt-5">
                  {modal === "login" ? (
                    <>Don't have an account?{" "}
                      <button onClick={() => openModal("register")} className="text-primary font-medium hover:underline">
                        Register
                      </button>
                    </>
                  ) : (
                    <>Already have an account?{" "}
                      <button onClick={() => openModal("login")} className="text-primary font-medium hover:underline">
                        Login
                      </button>
                    </>
                  )}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

