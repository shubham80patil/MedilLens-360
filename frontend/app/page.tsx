"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Bot, FileText, ShieldCheck, X, Eye, EyeOff, AlertTriangle } from "lucide-react";
import Link from "next/link";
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
    <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20 font-sans">
      {/* Navbar */}
      <nav className="border-b bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-primary rounded-lg flex items-center justify-center shadow-lg shadow-primary/20">
              <ShieldCheck className="text-primary-foreground h-5 w-5" />
            </div>
            <span className="font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70">
              MediLens-360
            </span>
          </div>
          <div className="hidden md:flex gap-8 text-sm font-medium text-muted-foreground">
            <Link href="#features" className="hover:text-primary transition-colors">Features</Link>
            <Link href="#how-it-works" className="hover:text-primary transition-colors">How it works</Link>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="rounded-full px-6" onClick={() => openModal("login")}>
              LOGIN
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="container mx-auto px-6 pt-24 pb-32">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-block px-4 py-1.5 rounded-full bg-secondary text-primary text-sm font-medium mb-6">
              ✨ Reimagining Medicine Safety
            </div>
            <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-foreground leading-tight">
              Intelligent Prescription <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-600">
                Analysis &amp; Safety
              </span>
            </h1>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed"
          >
            Your AI-powered health companion. Digitize prescriptions, verify medicine safety, and get personalized health advice instantly with our advanced RAG assistant.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="flex flex-col sm:flex-row gap-4 justify-center pt-8"
          >
            <Button
              size="lg"
              className="h-14 px-8 text-lg rounded-full shadow-xl shadow-primary/25 hover:shadow-primary/40 transition-all hover:scale-105"
              onClick={() => openModal("register")}
            >
              Register <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-14 px-8 text-lg rounded-full"
              onClick={() => openModal("login")}
            >
              Login
            </Button>
          </motion.div>
        </div>

        {/* Feature Cards */}
        <div id="features" className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mt-32">
          <FeatureCard
            icon={<FileText className="h-7 w-7 text-primary" />}
            title="Smart Digitization"
            description="Upload handwritten prescriptions and convert them into clear, digital schedules using advanced OCR."
            delay={0.6}
          />
          <FeatureCard
            icon={<ShieldCheck className="h-7 w-7 text-primary" />}
            title="Safety Verification"
            description="Verify medicine brands, check ingredients, and get instant safety alerts for allergies and interactions."
            delay={0.7}
          />
          <FeatureCard
            icon={<Bot className="h-7 w-7 text-primary" />}
            title="AI Health Assistant"
            description="Ask questions about your medicines, side effects, and diet interactions with our context-aware RAG chatbot."
            delay={0.8}
          />
        </div>
      </main>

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

function FeatureCard({ icon, title, description, delay }: { icon: React.ReactNode; title: string; description: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      whileHover={{ y: -5 }}
    >
      <Card className="h-full border-muted/40 shadow-lg shadow-slate-200/50 dark:shadow-none bg-card/50 backdrop-blur-sm">
        <CardHeader>
          <div className="h-12 w-12 rounded-xl bg-secondary/80 flex items-center justify-center mb-4">
            {icon}
          </div>
          <CardTitle className="text-xl">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <CardDescription className="text-base leading-relaxed">{description}</CardDescription>
        </CardContent>
      </Card>
    </motion.div>
  );
}
