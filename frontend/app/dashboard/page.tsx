"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    User, FileText, Calendar, AlertTriangle, Pill, Trash2, X, Eye,
    CheckCircle, ShieldAlert, ChevronRight, ClipboardList, Download
} from "lucide-react";
import { useEffect, useState } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { API } from "@/lib/api";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────

type PatientProfile = {
    name: string;
    age: string;
    allergies: string[];
    conditions: string[];
};

type Medicine = {
    name: string;
    dosage?: string;
    frequency?: string;
    original_text?: string;
};

type RiskAlert = {
    type: string;
    severity: string;
    medicine: string;
    message: string;
};

type RiskAnalysis = {
    alerts: RiskAlert[];
    safety_summary: string;
    overall_risk: string;
};

type AnalysisData = {
    medicines: Medicine[];
    risk_analysis: RiskAnalysis | null;
    schedule: any[];
};

type Prescription = {
    id: number;
    filename: string;
    upload_date: string;
    medicines: Medicine[];
    image_url?: string;
    risk_data?: AnalysisData | null;
};

// ─── Sub-component: Download PDF Button ─────────────────────────────────────

type DownloadPdfButtonProps = {
    analysis: AnalysisData;
    prescriptionName?: string;
    profile?: PatientProfile | null;
};

function DownloadPdfButton({ analysis, prescriptionName, profile }: DownloadPdfButtonProps) {
    const [loading, setLoading] = useState(false);

    const handleDownloadPdf = async () => {
        setLoading(true);
        try {
            const { jsPDF } = await import("jspdf");
            const doc = new jsPDF({ unit: "mm", format: "a4" });

            const pageW = doc.internal.pageSize.getWidth();
            const pageH = doc.internal.pageSize.getHeight();
            const margin = 18;
            const contentW = pageW - margin * 2;
            let y = margin;

            const BLUE = [37, 99, 235] as [number, number, number];
            const DARK = [17, 24, 39] as [number, number, number];
            const GRAY = [107, 114, 128] as [number, number, number];
            const RED = [185, 28, 28] as [number, number, number];
            const AMBER = [146, 64, 14] as [number, number, number];
            const GREEN = [4, 120, 87] as [number, number, number];
            const LINE_COLOR = [226, 232, 240] as [number, number, number];

            const riskAlerts: RiskAlert[] = analysis.risk_analysis?.alerts ?? [];
            const safetySummary = analysis.risk_analysis?.safety_summary;
            const hasHighRisk = riskAlerts.some(a => a.severity === "high");
            const hasAnyAlert = riskAlerts.length > 0;
            const safetyStatus = hasHighRisk
                ? { label: "Not Recommended — Serious conflict detected", color: "red" }
                : hasAnyAlert
                    ? { label: "Warning — Potential interaction or allergy risk", color: "amber" }
                    : { label: "Safe to Consume — No conflicts found", color: "emerald" };

            const checkPageBreak = (needed: number) => {
                if (y + needed > pageH - margin) {
                    doc.addPage();
                    y = margin;
                }
            };

            const drawWrappedText = (text: string, x: number, startY: number, maxW: number, lineH: number, color: [number, number, number] = DARK): number => {
                doc.setTextColor(...color);
                const lines = doc.splitTextToSize(text, maxW);
                lines.forEach((line: string) => {
                    checkPageBreak(lineH);
                    doc.text(line, x, startY);
                    startY += lineH;
                    y = startY;
                });
                return startY;
            };

            // ── Header Banner ──
            doc.setFillColor(...BLUE);
            doc.rect(0, 0, pageW, 28, "F");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(18);
            doc.setTextColor(255, 255, 255);
            doc.text("Prescription Analysis Report", margin, 17);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(200, 220, 255);
            const generatedDate = new Date().toLocaleString();
            doc.text(`Generated: ${generatedDate}`, pageW - margin, 22, { align: "right" });
            y = 36;

            // ── Prescription File Info ──
            if (prescriptionName) {
                doc.setFont("helvetica", "bold");
                doc.setFontSize(10);
                doc.setTextColor(...GRAY);
                doc.text("PRESCRIPTION FILE", margin, y);
                y += 5;
                doc.setFont("helvetica", "normal");
                doc.setFontSize(11);
                doc.setTextColor(...DARK);
                doc.text(prescriptionName, margin, y);
                y += 8;
            }

            // ── Patient Profile ──
            if (profile) {
                checkPageBreak(32);
                doc.setFillColor(245, 247, 255);
                doc.roundedRect(margin, y, contentW, 28, 2, 2, "F");
                doc.setFont("helvetica", "bold");
                doc.setFontSize(10);
                doc.setTextColor(...BLUE);
                doc.text("PATIENT PROFILE", margin + 4, y + 7);

                doc.setFont("helvetica", "normal");
                doc.setFontSize(9.5);
                doc.setTextColor(...DARK);
                const colW = contentW / 2;
                doc.text(`Name: ${profile.name}`, margin + 4, y + 14);
                doc.text(`Age: ${profile.age} years`, margin + 4 + colW, y + 14);

                const allergies = profile.allergies.length > 0 ? profile.allergies.join(", ") : "None";
                const conditions = profile.conditions.length > 0 ? profile.conditions.join(", ") : "None";
                doc.text(`Allergies: ${allergies}`, margin + 4, y + 21);
                doc.text(`Conditions: ${conditions}`, margin + 4 + colW, y + 21);
                y += 34;
            }

            // ── Divider ──
            doc.setDrawColor(...LINE_COLOR);
            doc.setLineWidth(0.4);
            doc.line(margin, y, pageW - margin, y);
            y += 8;

            // ── Extracted Medicines ──
            checkPageBreak(12);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.setTextColor(...BLUE);
            doc.text("Extracted Medicines", margin, y);
            y += 7;

            if (analysis.medicines && analysis.medicines.length > 0) {
                analysis.medicines.forEach((med, idx) => {
                    checkPageBreak(18);
                    const rowBg: [number, number, number] = idx % 2 === 0 ? [248, 250, 252] : [255, 255, 255];
                    doc.setFillColor(...rowBg);
                    doc.roundedRect(margin, y, contentW, 14, 1, 1, "F");
                    doc.setDrawColor(...LINE_COLOR);
                    doc.roundedRect(margin, y, contentW, 14, 1, 1, "S");

                    doc.setFillColor(...BLUE);
                    doc.circle(margin + 6, y + 7, 3.5, "F");
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(7);
                    doc.setTextColor(255, 255, 255);
                    doc.text(String(idx + 1), margin + 6, y + 7.8, { align: "center" });

                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(10);
                    doc.setTextColor(...DARK);
                    doc.text(med.name, margin + 14, y + 6);

                    if (med.original_text && med.original_text !== med.name) {
                        doc.setFont("helvetica", "italic");
                        doc.setFontSize(7.5);
                        doc.setTextColor(...GRAY);
                        doc.text(`(${med.original_text})`, margin + 14, y + 11);
                    }

                    const tags: string[] = [];
                    if (med.dosage) tags.push(med.dosage);
                    if (med.frequency) tags.push(med.frequency);
                    if (tags.length > 0) {
                        doc.setFont("helvetica", "normal");
                        doc.setFontSize(8);
                        let tagX = pageW - margin - 4;
                        tags.reverse().forEach(tag => {
                            const tw = doc.getTextWidth(tag) + 6;
                            tagX -= tw;
                            doc.setFillColor(219, 234, 254);
                            doc.roundedRect(tagX, y + 4, tw, 6, 1, 1, "F");
                            doc.setTextColor(...BLUE);
                            doc.text(tag, tagX + tw / 2, y + 8.5, { align: "center" });
                            tagX -= 3;
                        });
                    }

                    y += 17;
                });
            } else {
                checkPageBreak(10);
                doc.setFont("helvetica", "italic");
                doc.setFontSize(9.5);
                doc.setTextColor(...GRAY);
                doc.text("No medicines identified in this prescription.", margin, y);
                y += 10;
            }

            y += 4;
            doc.setDrawColor(...LINE_COLOR);
            doc.line(margin, y, pageW - margin, y);
            y += 8;

            // ── Medication Safety Assessment ──
            if (safetySummary) {
                checkPageBreak(40);
                doc.setFont("helvetica", "bold");
                doc.setFontSize(12);
                const statusColor = safetyStatus.color === "red" ? RED : safetyStatus.color === "amber" ? AMBER : GREEN;
                doc.setTextColor(...statusColor);
                doc.text("Medication Safety Assessment", margin, y);
                y += 6;

                const bannerBg: [number, number, number] = safetyStatus.color === "red" ? [254, 226, 226] : safetyStatus.color === "amber" ? [255, 243, 205] : [209, 250, 229];
                doc.setFillColor(...bannerBg);
                doc.roundedRect(margin, y, contentW, 10, 2, 2, "F");
                doc.setFont("helvetica", "bold");
                doc.setFontSize(9.5);
                doc.setTextColor(...statusColor);
                doc.text(safetyStatus.label, margin + 4, y + 7);
                y += 14;

                doc.setFont("helvetica", "normal");
                doc.setFontSize(9.5);
                y = drawWrappedText(safetySummary, margin, y, contentW, 5.5, DARK);
                y += 6;

                doc.setDrawColor(...LINE_COLOR);
                doc.line(margin, y, pageW - margin, y);
                y += 8;
            }

            // ── Safety Alerts ──
            if (riskAlerts.length > 0) {
                checkPageBreak(12);
                doc.setFont("helvetica", "bold");
                doc.setFontSize(12);
                doc.setTextColor(...RED);
                doc.text("Safety Alerts", margin, y);
                y += 3;
                doc.setFont("helvetica", "italic");
                doc.setFontSize(8.5);
                doc.setTextColor(...GRAY);
                doc.text("Based on your health profile", margin, y + 4);
                y += 10;

                riskAlerts.forEach((alert) => {
                    const alertColor: [number, number, number] = alert.severity === "high" ? RED : alert.severity === "medium" ? AMBER : [29, 78, 216];
                    const alertBg: [number, number, number] = alert.severity === "high" ? [254, 226, 226] : alert.severity === "medium" ? [255, 243, 205] : [219, 234, 254];

                    const msgLines = doc.splitTextToSize(alert.message, contentW - 24);
                    const boxH = Math.max(12, msgLines.length * 5 + 8);
                    checkPageBreak(boxH + 4);

                    doc.setFillColor(...alertBg);
                    doc.roundedRect(margin, y, contentW, boxH, 2, 2, "F");
                    doc.setDrawColor(...alertColor);
                    doc.setLineWidth(0.5);
                    doc.roundedRect(margin, y, contentW, boxH, 2, 2, "S");
                    doc.setLineWidth(0.4);

                    const severity = alert.severity.charAt(0).toUpperCase() + alert.severity.slice(1);
                    doc.setFillColor(...alertColor);
                    doc.roundedRect(margin + 3, y + 3, 16, 5, 1, 1, "F");
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(6.5);
                    doc.setTextColor(255, 255, 255);
                    doc.text(severity, margin + 11, y + 6.8, { align: "center" });

                    doc.setFont("helvetica", "normal");
                    doc.setFontSize(9);
                    doc.setTextColor(...alertColor);
                    let msgY = y + 7;
                    msgLines.forEach((line: string) => {
                        doc.text(line, margin + 22, msgY);
                        msgY += 5;
                    });

                    y += boxH + 4;
                });
            }

            // ── Footer ──
            const totalPages = (doc.internal as any).getNumberOfPages();
            for (let i = 1; i <= totalPages; i++) {
                doc.setPage(i);
                doc.setFont("helvetica", "normal");
                doc.setFontSize(8);
                doc.setTextColor(...GRAY);
                doc.text(`Page ${i} of ${totalPages}  •  MedAssist Prescription Analysis`, pageW / 2, pageH - 8, { align: "center" });
            }

            const filename = prescriptionName
                ? `analysis_${prescriptionName.replace(/\.[^.]+$/, "")}.pdf`
                : "prescription_analysis.pdf";
            doc.save(filename);
        } finally {
            setLoading(false);
        }
    };

    return (
        <button
            onClick={handleDownloadPdf}
            disabled={loading}
            title="Download PDF Report"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-sm shrink-0"
        >
            {loading ? (
                <>
                    <div className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                    Generating...
                </>
            ) : (
                <>
                    <Download className="h-4 w-4" />
                    Download PDF
                </>
            )}
        </button>
    );
}

// ─── Sub-component: Analysis Panel ───────────────────────────────────────────

type AnalysisPanelProps = {
    analysis: AnalysisData | null;
    prescriptionName?: string;
    profile?: PatientProfile | null;
};

function AnalysisPanel({ analysis, prescriptionName, profile }: AnalysisPanelProps) {
    if (!analysis) {
        return (
            <div className="flex flex-col items-center justify-center h-full min-h-[300px] text-center p-8 border-2 border-dashed border-muted rounded-xl bg-muted/5">
                <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center mb-4 text-muted-foreground/40">
                    <ClipboardList className="h-8 w-8" />
                </div>
                <h3 className="font-semibold text-base text-muted-foreground">Select a prescription to view analysis.</h3>
                <p className="text-sm text-muted-foreground/60 mt-1 max-w-xs">
                    Click any prescription card on the left to load its analysis results here.
                </p>
            </div>
        );
    }

    const riskAlerts: RiskAlert[] = analysis.risk_analysis?.alerts ?? [];
    const safetySummary = analysis.risk_analysis?.safety_summary;
    const hasHighRisk = riskAlerts.some(a => a.severity === "high");
    const hasAnyAlert = riskAlerts.length > 0;

    const safetyStatus = hasHighRisk
        ? { label: "Not Recommended — Serious conflict detected", color: "red" }
        : hasAnyAlert
            ? { label: "Warning — Potential interaction or allergy risk", color: "amber" }
            : { label: "Safe to Consume — No conflicts found", color: "emerald" };

    return (
        <div className="space-y-5 overflow-y-auto pr-1">
            {/* Extracted Medicines */}
            <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent shadow-sm">
                <CardHeader className="pb-3">
                    <CardTitle className="text-primary flex items-center gap-2 text-base">
                        <CheckCircle className="h-4 w-4" /> Extracted Medicines
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {analysis.medicines && analysis.medicines.length > 0 ? (
                        <ul className="space-y-2">
                            {analysis.medicines.map((med, i) => (
                                <li key={i} className="bg-background p-3 rounded-lg border text-sm shadow-sm">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-start gap-2 flex-1 min-w-0">
                                            <Pill className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                                            <div className="min-w-0">
                                                <span className="font-medium">{med.name}</span>
                                                {med.original_text && med.original_text !== med.name && (
                                                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                                        Original: {med.original_text}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex flex-col gap-1 items-end shrink-0">
                                            {med.dosage && (
                                                <span className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full whitespace-nowrap">
                                                    {med.dosage}
                                                </span>
                                            )}
                                            {med.frequency && (
                                                <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full whitespace-nowrap">
                                                    {med.frequency}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-muted-foreground">No medicines identified in this prescription.</p>
                    )}
                </CardContent>
            </Card>

            {/* Medication Safety Assessment */}
            {safetySummary && (
                <Card className={cn(
                    "border shadow-sm",
                    safetyStatus.color === "red"
                        ? "border-red-300 dark:border-red-800 bg-gradient-to-br from-red-50 to-transparent dark:from-red-900/10"
                        : safetyStatus.color === "amber"
                            ? "border-amber-200 dark:border-amber-800 bg-gradient-to-br from-amber-50 to-transparent dark:from-amber-900/10"
                            : "border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-transparent dark:from-emerald-900/10"
                )}>
                    <CardHeader className="pb-3">
                        <CardTitle className={cn(
                            "flex items-center gap-2 text-base",
                            safetyStatus.color === "red"
                                ? "text-red-700 dark:text-red-400"
                                : safetyStatus.color === "amber"
                                    ? "text-amber-700 dark:text-amber-400"
                                    : "text-emerald-700 dark:text-emerald-400"
                        )}>
                            <ShieldAlert className="h-4 w-4" /> Medication Safety Assessment
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className={cn(
                            "flex items-start gap-3 p-3 rounded-xl border",
                            safetyStatus.color === "red"
                                ? "bg-red-100/60 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                                : safetyStatus.color === "amber"
                                    ? "bg-amber-100/60 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800"
                                    : "bg-emerald-100/60 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800"
                        )}>
                            <div className={cn(
                                "p-2 rounded-full shrink-0",
                                safetyStatus.color === "red"
                                    ? "bg-red-200 dark:bg-red-900/40 text-red-600 dark:text-red-400"
                                    : safetyStatus.color === "amber"
                                        ? "bg-amber-200 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400"
                                        : "bg-emerald-200 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400"
                            )}>
                                {hasAnyAlert ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                            </div>
                            <div className="space-y-1">
                                <p className={cn(
                                    "font-semibold text-sm",
                                    safetyStatus.color === "red"
                                        ? "text-red-900 dark:text-red-300"
                                        : safetyStatus.color === "amber"
                                            ? "text-amber-900 dark:text-amber-300"
                                            : "text-emerald-900 dark:text-emerald-300"
                                )}>
                                    {safetyStatus.label}
                                </p>
                                <p className={cn(
                                    "text-sm leading-relaxed",
                                    safetyStatus.color === "red"
                                        ? "text-red-800/80 dark:text-red-200/80"
                                        : safetyStatus.color === "amber"
                                            ? "text-amber-800/80 dark:text-amber-200/80"
                                            : "text-emerald-800/80 dark:text-emerald-200/80"
                                )}>
                                    {safetySummary}
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Safety Alerts */}
            {riskAlerts.length > 0 && (
                <Card className="border-destructive/30 bg-gradient-to-br from-destructive/5 to-transparent">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-destructive flex items-center gap-2 text-base">
                            <ShieldAlert className="h-4 w-4" /> Safety Alerts
                        </CardTitle>
                        <CardDescription>Based on your health profile</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-2">
                            {riskAlerts.map((alert, i) => (
                                <li
                                    key={i}
                                    className={cn(
                                        "p-3 rounded-lg border text-sm flex items-start gap-2",
                                        alert.severity === "high"
                                            ? "bg-destructive/10 border-destructive/30 text-destructive"
                                            : alert.severity === "medium"
                                                ? "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200"
                                                : "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200"
                                    )}
                                >
                                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                                    <span>{alert.message}</span>
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>
            )}

            {/* No analysis data */}
            {!safetySummary && riskAlerts.length === 0 && analysis.medicines.length > 0 && (
                <div className="text-sm text-muted-foreground text-center py-4">
                    Run prescriptions through the Prescription Analysis page to generate safety data.
                </div>
            )}
        </div>
    );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DashboardPage() {
    const [profile, setProfile] = useState<PatientProfile | null>(null);
    const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisData | null>(null);
    const [analysisLoading, setAnalysisLoading] = useState(false);

    const fetchData = async () => {
        setLoading(true);
        setFetchError(false);
        try {
            const headers = getAuthHeaders();
            const [profileRes, prescriptionsRes] = await Promise.all([
                fetch(`${API}/profile`, { headers }),
                fetch(`${API}/prescriptions`, { headers }),
            ]);

            if (profileRes.ok) {
                const profileData = await profileRes.json();
                if (profileData.name) setProfile(profileData);
            }

            if (prescriptionsRes.ok) {
                const prescriptionsData = await prescriptionsRes.json();
                setPrescriptions(prescriptionsData);
            }
        } catch (error) {
            console.error("Error fetching dashboard data:", error);
            setFetchError(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleDelete = async (id: number, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm("Are you sure you want to delete this prescription?")) return;

        try {
            const res = await fetch(`${API}/prescriptions/${id}`, {
                method: "DELETE",
                headers: getAuthHeaders(),
            });

            if (res.ok) {
                setPrescriptions((prev) => prev.filter((p) => p.id !== id));
                if (selectedId === id) {
                    setSelectedId(null);
                    setSelectedAnalysis(null);
                }
            } else {
                alert("Failed to delete prescription");
            }
        } catch (error) {
            console.error("Error deleting prescription:", error);
        }
    };

    const handleViewImage = (e: React.MouseEvent, imageUrl: string) => {
        e.stopPropagation();
        setSelectedImage(imageUrl);
    };

    const handleSelectPrescription = async (script: Prescription) => {
        setSelectedId(script.id);
        setAnalysisLoading(true);

        // If already cached in the prescription list, use it
        if (script.risk_data) {
            setSelectedAnalysis(script.risk_data);
            setAnalysisLoading(false);
            return;
        }

        // Otherwise fetch from backend
        try {
            const res = await fetch(`${API}/prescriptions/${script.id}/analysis`, {
                headers: getAuthHeaders(),
            });
            if (res.ok) {
                const data = await res.json();
                const analysis: AnalysisData = {
                    medicines: data.medicines?.length > 0 ? data.medicines : script.medicines,
                    risk_analysis: data.risk_analysis ?? null,
                    schedule: data.schedule ?? [],
                };
                setSelectedAnalysis(analysis);
                // Cache in local state
                setPrescriptions(prev =>
                    prev.map(p => p.id === script.id ? { ...p, risk_data: analysis } : p)
                );
            } else {
                // Fallback: show medicines from the listing
                setSelectedAnalysis({
                    medicines: script.medicines,
                    risk_analysis: null,
                    schedule: [],
                });
            }
        } catch {
            setSelectedAnalysis({
                medicines: script.medicines,
                risk_analysis: null,
                schedule: [],
            });
        } finally {
            setAnalysisLoading(false);
        }
    };

    // ─── Loading / Error States ──────────────────────────────────────────────

    if (loading) {
        return <div className="p-8 text-center text-muted-foreground">Loading dashboard...</div>;
    }

    if (fetchError) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
                <div className="h-14 w-14 rounded-full bg-destructive/10 flex items-center justify-center">
                    <AlertTriangle className="h-7 w-7 text-destructive" />
                </div>
                <div>
                    <h3 className="font-semibold text-lg">Could not reach the server</h3>
                    <p className="text-muted-foreground text-sm mt-1">Make sure the backend is running, then try again.</p>
                </div>
                <button
                    onClick={fetchData}
                    className="mt-2 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
                >
                    Retry
                </button>
            </div>
        );
    }

    // ─── Render ──────────────────────────────────────────────────────────────

    return (
        <div className="space-y-6 relative">
            {/* Image Modal */}
            {selectedImage && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
                    onClick={() => setSelectedImage(null)}
                >
                    <div className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center">
                        <button
                            onClick={() => setSelectedImage(null)}
                            className="absolute -top-12 right-0 text-white hover:text-gray-300 p-2"
                        >
                            <X className="h-8 w-8" />
                        </button>
                        <img
                            src={`${API}${selectedImage}`}
                            alt="Prescription"
                            className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl bg-white"
                            onClick={(e) => e.stopPropagation()}
                        />
                    </div>
                </div>
            )}

            {/* Page Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Dashboard Overview</h1>
                <p className="text-muted-foreground mt-2">
                    Welcome back{profile?.name ? `, ${profile.name}` : ""}. Here is your health summary.
                </p>
            </div>

            {/* Two-Column Layout */}
            <div className="flex gap-6 items-start flex-col lg:flex-row">

                {/* LEFT COLUMN: Profile + Prescriptions */}
                <div className="flex flex-col gap-5 w-full lg:w-2/5 shrink-0">

                    {/* Patient Profile Card */}
                    <Card className="h-fit card-accent">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <User className="h-5 w-5 text-primary" />
                                Patient Profile
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            {profile ? (
                                <>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <div className="text-sm font-medium text-muted-foreground">Name</div>
                                            <div className="text-base font-medium">{profile.name}</div>
                                        </div>
                                        <div>
                                            <div className="text-sm font-medium text-muted-foreground">Age</div>
                                            <div className="text-base font-medium">{profile.age} years</div>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-sm font-medium text-muted-foreground mb-2">Known Allergies</div>
                                        <div className="flex flex-wrap gap-2">
                                            {profile.allergies.length > 0 ? (
                                                profile.allergies.map((allergy, i) => (
                                                    <span key={i} className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive">
                                                        <AlertTriangle className="h-3 w-3" /> {allergy}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-sm text-muted-foreground">No allergies recorded</span>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-sm font-medium text-muted-foreground mb-2">Medical Conditions</div>
                                        <div className="flex flex-wrap gap-2">
                                            {profile.conditions.length > 0 ? (
                                                profile.conditions.map((condition, i) => (
                                                    <span key={i} className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                                                        {condition}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-sm text-muted-foreground">No conditions recorded</span>
                                            )}
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="text-center py-6">
                                    <p className="text-muted-foreground mb-4">No profile information found.</p>
                                    <a href="/dashboard/settings" className="text-primary hover:underline text-sm font-medium">
                                        Set up your profile &rarr;
                                    </a>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Recent Prescriptions Card */}
                    <Card className="h-fit card-accent">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <FileText className="h-5 w-5 text-primary" />
                                Recent Prescriptions
                            </CardTitle>
                            <CardDescription>Click a card to view its analysis.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {prescriptions.length > 0 ? (
                                <div className="space-y-3">
                                    {prescriptions.map((script) => {
                                        const isSelected = selectedId === script.id;
                                        return (
                                            <div
                                                key={script.id}
                                                onClick={() => handleSelectPrescription(script)}
                                                className={cn(
                                                    "flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer group",
                                                    isSelected
                                                        ? "border-primary bg-primary/5 shadow-sm"
                                                        : "border-border bg-card hover:bg-accent/50"
                                                )}
                                            >
                                                {/* Icon */}
                                                <div className={cn(
                                                    "h-9 w-9 rounded-lg flex items-center justify-center mt-0.5 shrink-0 transition-colors",
                                                    isSelected
                                                        ? "bg-primary text-primary-foreground"
                                                        : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
                                                )}>
                                                    <Pill className="h-4 w-4" />
                                                </div>

                                                {/* Content */}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className={cn(
                                                            "font-medium text-sm truncate",
                                                            isSelected && "text-primary"
                                                        )}>
                                                            {script.filename}
                                                        </p>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <span className="text-xs text-muted-foreground whitespace-nowrap flex items-center gap-1">
                                                                <Calendar className="h-3 w-3" />
                                                                {new Date(script.upload_date).toLocaleDateString()}
                                                            </span>
                                                            {/* Eye / View Image */}
                                                            {script.image_url && (
                                                                <button
                                                                    onClick={(e) => handleViewImage(e, script.image_url!)}
                                                                    className="p-1 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                                                                    title="View Prescription Image"
                                                                >
                                                                    <Eye className="h-4 w-4" />
                                                                </button>
                                                            )}
                                                            {/* Delete */}
                                                            <button
                                                                onClick={(e) => handleDelete(script.id, e)}
                                                                className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                                                title="Delete Prescription"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <p className="text-xs text-muted-foreground mt-0.5">
                                                        {script.medicines.length} medicine{script.medicines.length !== 1 ? "s" : ""} identified
                                                    </p>

                                                    <div className="flex flex-wrap gap-1 mt-1.5">
                                                        {script.medicines.slice(0, 3).map((med, i) => (
                                                            <span key={i} className="text-xs bg-secondary px-1.5 py-0.5 rounded text-secondary-foreground">
                                                                {med.name}
                                                            </span>
                                                        ))}
                                                        {script.medicines.length > 3 && (
                                                            <span className="text-xs text-muted-foreground px-1.5 py-0.5">
                                                                +{script.medicines.length - 3} more
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Arrow indicator */}
                                                <ChevronRight className={cn(
                                                    "h-4 w-4 mt-1 shrink-0 transition-colors",
                                                    isSelected ? "text-primary" : "text-muted-foreground/40 group-hover:text-muted-foreground"
                                                )} />
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-10 border-2 border-dashed rounded-lg">
                                    <FileText className="h-9 w-9 text-muted-foreground mx-auto mb-3" />
                                    <h3 className="font-medium text-sm">No prescriptions yet</h3>
                                    <p className="text-sm text-muted-foreground mt-1 mb-4">Upload your first prescription to get started.</p>
                                    <a href="/dashboard/prescription" className="text-primary hover:underline text-sm font-medium">
                                        Upload Prescription &rarr;
                                    </a>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* RIGHT COLUMN: Prescription Analysis Details */}
                <div className="w-full lg:flex-1 min-w-0">
                    <Card className="h-fit card-accent">
                        <CardHeader>
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <CardTitle className="flex items-center gap-2">
                                        <ShieldAlert className="h-5 w-5 text-primary" />
                                        Prescription Analysis Details
                                    </CardTitle>
                                    <CardDescription className="mt-1">
                                        {selectedId
                                            ? analysisLoading
                                                ? "Loading analysis..."
                                                : "Analysis results for the selected prescription."
                                            : "Select a prescription from the left to view its analysis."}
                                    </CardDescription>
                                </div>
                                {selectedAnalysis && !analysisLoading && (
                                    <DownloadPdfButton
                                        analysis={selectedAnalysis}
                                        prescriptionName={prescriptions.find(p => p.id === selectedId)?.filename}
                                        profile={profile}
                                    />
                                )}
                            </div>
                        </CardHeader>
                        <CardContent>
                            {analysisLoading ? (
                                <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
                                    <div className="h-5 w-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                                    <span className="text-sm">Loading analysis...</span>
                                </div>
                            ) : (
                                <AnalysisPanel
                                    analysis={selectedAnalysis}
                                    prescriptionName={prescriptions.find(p => p.id === selectedId)?.filename}
                                    profile={profile}
                                />
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
