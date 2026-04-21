"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Upload, X, FileText, AlertTriangle, Trash2, Eye, Image as ImageIcon,
    ClipboardList, Download, Loader2
} from "lucide-react";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { getAuthHeaders } from "@/lib/auth";
import { API } from "@/lib/api";
import ReactMarkdown from "react-markdown";
import jsPDF from "jspdf";

// ─── Types ───────────────────────────────────────────────────────────────────

type MedicalReport = {
    id: number;
    report_name: string;
    report_type: string;
    filename: string;
    file_path: string | null;
    file_type: string;
    extracted_text?: string;
    summary?: string;
    upload_date: string;
};

// ─── Helper: Generate Summary PDF ────────────────────────────────────────────

/**
 * Strip emoji, symbols, and other non-Latin Unicode characters that
 * jsPDF's built-in Helvetica font cannot render (they produce garbled
 * `& p&& &D&i&...` output). Keeps basic ASCII + Latin-1 Supplement.
 */
function cleanText(text: string): string {
    return text
        // Remove emoji & pictographs (covers most common emoji ranges)
        .replace(/[\u{1F600}-\u{1F64F}]/gu, "")   // Emoticons
        .replace(/[\u{1F300}-\u{1F5FF}]/gu, "")   // Misc Symbols & Pictographs
        .replace(/[\u{1F680}-\u{1F6FF}]/gu, "")   // Transport & Map
        .replace(/[\u{1F900}-\u{1F9FF}]/gu, "")   // Supplemental Symbols
        .replace(/[\u{1FA00}-\u{1FA6F}]/gu, "")   // Chess Symbols
        .replace(/[\u{1FA70}-\u{1FAFF}]/gu, "")   // Symbols Extended-A
        .replace(/[\u{2600}-\u{26FF}]/gu, "")      // Misc Symbols (☀, ⚠, etc.)
        .replace(/[\u{2700}-\u{27BF}]/gu, "")      // Dingbats (✅, ✔, etc.)
        .replace(/[\u{FE00}-\u{FE0F}]/gu, "")      // Variation Selectors
        .replace(/[\u{200D}]/gu, "")                // Zero-width joiner
        .replace(/[\u{20E3}]/gu, "")                // Combining enclosing keycap
        .replace(/[\u{E0020}-\u{E007F}]/gu, "")   // Tags
        .replace(/\s{2,}/g, " ")                    // Collapse extra whitespace
        .trim();
}

function generateSummaryPDF(report: MedicalReport) {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - margin * 2;
    let y = 20;

    const checkPageBreak = (needed: number) => {
        if (y + needed > doc.internal.pageSize.getHeight() - 20) {
            doc.addPage();
            y = 20;
        }
    };

    // ── Title ──
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 58, 138); // Dark blue
    doc.text(cleanText(report.report_name), margin, y);
    y += 10;

    // ── Accent line ──
    doc.setDrawColor(59, 130, 246);
    doc.setLineWidth(0.8);
    doc.line(margin, y, pageWidth - margin, y);
    y += 10;

    // ── Meta info ──
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);

    const uploadDate = new Date(report.upload_date).toLocaleDateString("en-IN", {
        day: "numeric", month: "long", year: "numeric",
    });
    doc.text(`Report Type:  ${report.report_type}`, margin, y);
    y += 6;
    doc.text(`Upload Date:  ${uploadDate}`, margin, y);
    y += 6;
    doc.text(`Original File:  ${report.filename}`, margin, y);
    y += 12;

    // ── Section header ──
    doc.setDrawColor(229, 231, 235);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 10;

    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 58, 138);
    doc.text("AI Report Summary", margin, y);
    y += 10;

    // ── Summary content ──
    if (report.summary) {
        const lines = report.summary.split("\n");
        doc.setFontSize(10);

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) {
                y += 4;
                continue;
            }

            // Markdown headings — clean text before rendering
            if (trimmed.startsWith("### ")) {
                checkPageBreak(12);
                doc.setFont("helvetica", "bold");
                doc.setFontSize(11);
                doc.setTextColor(55, 65, 81);
                doc.text(cleanText(trimmed.replace(/^###\s*/, "")), margin, y);
                y += 7;
                doc.setFontSize(10);
                continue;
            }
            if (trimmed.startsWith("## ")) {
                checkPageBreak(14);
                doc.setFont("helvetica", "bold");
                doc.setFontSize(12);
                doc.setTextColor(30, 58, 138);
                doc.text(cleanText(trimmed.replace(/^##\s*/, "")), margin, y);
                y += 8;
                doc.setFontSize(10);
                continue;
            }
            if (trimmed.startsWith("# ")) {
                checkPageBreak(16);
                doc.setFont("helvetica", "bold");
                doc.setFontSize(14);
                doc.setTextColor(30, 58, 138);
                doc.text(cleanText(trimmed.replace(/^#\s*/, "")), margin, y);
                y += 9;
                doc.setFontSize(10);
                continue;
            }

            // Bullet points — detect before stripping markdown
            let text = trimmed;
            const isBullet = /^[-*•]\s/.test(text);
            if (isBullet) {
                text = text.replace(/^[-*•]\s*/, "");
            }

            // Check if the line contains bold segments
            const hasBold = /\*\*(.*?)\*\*/.test(text);

            // Clean emoji FIRST, then strip markdown bold markers
            text = cleanText(text).replace(/\*\*(.*?)\*\*/g, "$1");

            const xOffset = isBullet ? margin + 6 : margin;
            const wrapWidth = isBullet ? contentWidth - 6 : contentWidth;

            if (hasBold) {
                // Render the whole line — split into bold/normal segments
                // For simplicity, detect if line STARTS with bold to set font
                const startsWithBold = trimmed.replace(/^[-*•]\s*/, "").startsWith("**");
                doc.setFont("helvetica", startsWithBold ? "bold" : "normal");
            } else {
                doc.setFont("helvetica", "normal");
            }
            doc.setTextColor(55, 65, 81);

            const wrap = doc.splitTextToSize(text, wrapWidth);

            for (let i = 0; i < wrap.length; i++) {
                checkPageBreak(6);
                if (i === 0 && isBullet) {
                    doc.text("•", margin + 1, y);
                }
                doc.text(wrap[i], xOffset, y);
                y += 5.5;
            }
            y += 1;
        }
    } else {
        doc.setFont("helvetica", "italic");
        doc.setTextColor(150, 150, 150);
        doc.text("No AI summary available for this report.", margin, y);
    }

    // ── Footer ──
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(180, 180, 180);
        doc.text(
           `Generated by MediLens-360  |  Page ${i} of ${pageCount}`,
            pageWidth / 2, doc.internal.pageSize.getHeight() - 10,
            { align: "center" }
        );
    }

    // ── Download ──
    const safeName = report.report_name.replace(/[^a-zA-Z0-9]/g, "_");
    doc.save(`${safeName}_Summary.pdf`);
}

// ─── Sub-component: Report Analysis Panel ────────────────────────────────────

function ReportAnalysisPanel({ report }: { report: MedicalReport | null }) {
    if (!report) {
        return (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-center p-8 border-2 border-dashed border-border rounded-xl bg-white shadow-sm">
                <div className="h-16 w-16 bg-secondary rounded-full flex items-center justify-center mb-4 text-muted-foreground">
                    <ClipboardList className="h-8 w-8" />
                </div>
                <h3 className="font-semibold text-base text-foreground">Select a report to view analysis</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-xs">
                    Click any report card on the left to see AI-generated analysis and findings.
                </p>
            </div>
        );
    }

    // Determine report type badge color
    const typeColor = report.report_type.toLowerCase().includes("blood")
        ? "bg-red-100 text-red-700"
        : report.report_type.toLowerCase().includes("mri")
            ? "bg-blue-100 text-blue-700"
            : report.report_type.toLowerCase().includes("ct")
                ? "bg-purple-100 text-purple-700"
                : "bg-secondary text-secondary-foreground";

    return (
        <div className="space-y-5 overflow-y-auto pr-1">
            {/* Report Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold">{report.report_name}</h2>
                    <p className="text-sm text-muted-foreground mt-0.5">
                        {report.filename} • {new Date(report.upload_date).toLocaleDateString("en-IN", {
                            day: "numeric", month: "short", year: "numeric"
                        })}
                    </p>
                </div>
                <span className={cn("px-3 py-1 rounded-full text-xs font-semibold", typeColor)}>
                    {report.report_type}
                </span>
            </div>

            {/* AI Summary Card */}
            {report.summary && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                >
                    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent shadow-lg">
                        <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-primary flex items-center gap-2 text-base">
                                    <AlertTriangle className="h-4 w-4" /> AI Report Summary
                                </CardTitle>
                                <button
                                    onClick={() => generateSummaryPDF(report)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                                    title="Download AI Summary as PDF"
                                >
                                    <Download className="h-3.5 w-3.5" /> Download PDF
                                </button>
                            </div>
                            <CardDescription>Key findings and abnormalities</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="markdown-body text-sm">
                                <ReactMarkdown>{report.summary}</ReactMarkdown>
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>
            )}

            {/* Full Report Viewer */}
            {report.file_path && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.1 }}
                >
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Eye className="h-4 w-4 text-primary" /> Report File
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {report.file_type === "pdf" ? (
                                <div className="space-y-3">
                                    <div className="flex items-center gap-3 p-4 bg-muted/30 rounded-lg border">
                                        <FileText className="h-10 w-10 text-red-500" />
                                        <div className="flex-1">
                                            <p className="font-medium text-sm">{report.filename}</p>
                                            <p className="text-xs text-muted-foreground">PDF Document</p>
                                        </div>
                                        <a
                                            href={`${API}${report.file_path}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors"
                                        >
                                            <Eye className="h-4 w-4" /> View Original
                                        </a>
                                    </div>
                                </div>
                            ) : (
                                <div className="rounded-lg overflow-hidden border bg-muted/20">
                                    <img
                                        src={`${API}${report.file_path}`}
                                        alt={report.filename}
                                        className="w-full h-auto max-h-[500px] object-contain"
                                    />
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </motion.div>
            )}

            {/* Extracted Text (Collapsed) */}
            {report.extracted_text && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.2 }}
                >
                    <details className="group">
                        <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                            View Extracted Text
                        </summary>
                        <pre className="mt-2 text-xs bg-muted/50 p-3 rounded-md whitespace-pre-wrap max-h-60 overflow-auto border">
                            {report.extracted_text}
                        </pre>
                    </details>
                </motion.div>
            )}
        </div>
    );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function MedicalReportsPage() {
    const [reports, setReports] = useState<MedicalReport[]>([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState(false);

    // Upload state
    const [file, setFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);

    // Selection state
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [selectedReport, setSelectedReport] = useState<MedicalReport | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);

    // Image viewer
    const [viewerImage, setViewerImage] = useState<string | null>(null);

    // ─── Fetch Reports ─────────────────────────────────────────────────────

    const fetchReports = async () => {
        setLoading(true);
        setFetchError(false);
        try {
            const res = await fetch(`${API}/reports`, { headers: getAuthHeaders() });
            if (res.ok) {
                setReports(await res.json());
            }
        } catch {
            setFetchError(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReports();
    }, []);

    // ─── Upload Handler ────────────────────────────────────────────────────

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
            setUploadError(null);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const droppedFile = e.dataTransfer.files[0];
            const allowed = ["image/jpeg", "image/png", "image/jpg", "application/pdf"];
            if (allowed.includes(droppedFile.type)) {
                setFile(droppedFile);
                setUploadError(null);
            } else {
                setUploadError("Only PDF, JPG, or PNG files are supported.");
            }
        }
    };

    const handleUpload = async () => {
        if (!file) return;
        setIsUploading(true);
        setUploadError(null);

        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await fetch(`${API}/reports/upload`, {
                method: "POST",
                headers: getAuthHeaders(),
                body: formData,
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.detail || "Failed to upload and analyze report");
            }

            const newReport = await res.json();
            setReports((prev) => [newReport, ...prev]);
            setSelectedId(newReport.id);
            setSelectedReport(newReport);
            setFile(null);

            // Reset file input
            const input = document.getElementById("report-upload") as HTMLInputElement;
            if (input) input.value = "";
        } catch (err: any) {
            setUploadError(err.message || "Error uploading report. Please try again.");
        } finally {
            setIsUploading(false);
        }
    };

    // ─── Select Report ─────────────────────────────────────────────────────

    const handleSelectReport = async (report: MedicalReport) => {
        setSelectedId(report.id);
        setDetailLoading(true);

        try {
            const res = await fetch(`${API}/reports/${report.id}`, {
                headers: getAuthHeaders(),
            });
            if (res.ok) {
                setSelectedReport(await res.json());
            } else {
                setSelectedReport(report);
            }
        } catch {
            setSelectedReport(report);
        } finally {
            setDetailLoading(false);
        }
    };

    // ─── Delete Handlers ───────────────────────────────────────────────────

    const handleDeleteReport = async (id: number, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm("Are you sure you want to delete this report?")) return;

        try {
            const res = await fetch(`${API}/reports/${id}`, {
                method: "DELETE",
                headers: getAuthHeaders(),
            });
            if (res.ok) {
                setReports((prev) => prev.filter((r) => r.id !== id));
                if (selectedId === id) {
                    setSelectedId(null);
                    setSelectedReport(null);
                }
            } else {
                alert("Failed to delete report");
            }
        } catch {
            console.error("Error deleting report");
        }
    };

    const handleDeleteFile = async (id: number, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm("Delete the file from this report?")) return;

        try {
            const res = await fetch(`${API}/reports/${id}/file`, {
                method: "DELETE",
                headers: getAuthHeaders(),
            });
            if (res.ok) {
                setReports((prev) =>
                    prev.map((r) => (r.id === id ? { ...r, file_path: null } : r))
                );
                if (selectedId === id && selectedReport) {
                    setSelectedReport({ ...selectedReport, file_path: null });
                }
            }
        } catch {
            console.error("Error deleting file");
        }
    };

    // ─── Loading / Error ───────────────────────────────────────────────────

    if (loading) {
        return <div className="p-8 text-center text-muted-foreground">Loading reports...</div>;
    }

    if (fetchError) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
                <div className="h-14 w-14 rounded-full bg-destructive/10 flex items-center justify-center">
                    <AlertTriangle className="h-7 w-7 text-destructive" />
                </div>
                <div>
                    <h3 className="font-semibold text-lg">Could not reach the server</h3>
                    <p className="text-muted-foreground text-sm mt-1">
                        Make sure the backend is running, then try again.
                    </p>
                </div>
                <button
                    onClick={fetchReports}
                    className="mt-2 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
                >
                    Retry
                </button>
            </div>
        );
    }

    // ─── Render ────────────────────────────────────────────────────────────

    return (
        <div className="space-y-6 relative">
            {/* Image Modal */}
            {viewerImage && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
                    onClick={() => setViewerImage(null)}
                >
                    <div className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center">
                        <button
                            onClick={() => setViewerImage(null)}
                            className="absolute -top-12 right-0 text-white hover:text-gray-300 p-2"
                        >
                            <X className="h-8 w-8" />
                        </button>
                        <img
                            src={viewerImage}
                            alt="Report"
                            className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl bg-white"
                            onClick={(e) => e.stopPropagation()}
                        />
                    </div>
                </div>
            )}

            {/* Page Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Medical Reports Analysis</h1>
                <p className="text-muted-foreground mt-2">
                    Upload and analyze your medical reports. AI identifies key findings and abnormalities.
                </p>
            </div>

            {/* Two-Column Layout */}
            <div className="flex gap-6 items-start flex-col lg:flex-row">

                {/* LEFT COLUMN: Upload + Reports List */}
                <div className="flex flex-col gap-5 w-full lg:w-2/5 shrink-0">

                    {/* Upload Section */}
                    <Card className="h-fit card-accent">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2">
                                <Upload className="h-5 w-5 text-primary" />
                                Upload Medical Report
                            </CardTitle>
                            <CardDescription>Supported: PDF, JPG, PNG</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div
                                onDrop={handleDrop}
                                onDragOver={(e) => e.preventDefault()}
                                className={cn(
                                    "border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:bg-secondary/50",
                                    file ? "border-primary bg-primary/5" : "border-muted-foreground/25"
                                )}
                            >
                                <input
                                    type="file"
                                    id="report-upload"
                                    className="hidden"
                                    accept="image/jpeg,image/png,image/jpg,application/pdf"
                                    onChange={handleFileChange}
                                />

                                {!file ? (
                                    <label htmlFor="report-upload" className="flex flex-col items-center cursor-pointer">
                                        <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center mb-3 text-primary">
                                            <Upload className="h-6 w-6" />
                                        </div>
                                        <span className="text-sm font-medium">Click to upload or drag and drop</span>
                                        <span className="text-xs text-muted-foreground mt-1">PDF, JPG, or PNG • Max 10MB</span>
                                    </label>
                                ) : (
                                    <div className="relative w-full">
                                        <div className="flex items-center gap-3 bg-background p-3 rounded-lg border shadow-sm">
                                            <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary shrink-0">
                                                {file.type === "application/pdf" ? (
                                                    <FileText className="h-5 w-5" />
                                                ) : (
                                                    <ImageIcon className="h-5 w-5" />
                                                )}
                                            </div>
                                            <div className="flex-1 text-left min-w-0">
                                                <p className="text-sm font-medium truncate">{file.name}</p>
                                                <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p>
                                            </div>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setFile(null); }}
                                                className="text-muted-foreground hover:text-destructive transition-colors p-1"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <Button
                                className="w-full mt-4"
                                size="lg"
                                onClick={handleUpload}
                                disabled={!file || isUploading}
                            >
                                {isUploading ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        Analyzing Report...
                                    </>
                                ) : (
                                    "Upload & Analyze"
                                )}
                            </Button>

                            {uploadError && (
                                <div className="mt-3 p-3 bg-destructive/10 text-destructive rounded-md flex items-center gap-2 text-sm">
                                    <AlertTriangle className="h-4 w-4 shrink-0" />
                                    {uploadError}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Reports List */}
                    <div className="space-y-3">
                        <h2 className="text-lg font-semibold flex items-center gap-2">
                            <ClipboardList className="h-5 w-5 text-primary" />
                            Your Reports
                            {reports.length > 0 && (
                                <span className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                                    {reports.length}
                                </span>
                            )}
                        </h2>

                        {reports.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">
                                <ClipboardList className="h-10 w-10 mx-auto mb-3 opacity-30" />
                                <p className="text-sm">No reports uploaded yet.</p>
                                <p className="text-xs mt-1">Upload your first medical report above.</p>
                            </div>
                        ) : (
                            <div className="space-y-2 max-h-[calc(100vh-340px)] overflow-y-auto pr-1 scroll-smooth">
                                {reports.map((report) => (
                                    <motion.div
                                        key={report.id}
                                        initial={{ opacity: 0, y: 5 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.2 }}
                                    >
                                        <Card
                                            className={cn(
                                                "cursor-pointer transition-all hover:shadow-md hover:border-primary/40",
                                                selectedId === report.id
                                                    ? "border-primary shadow-md bg-primary/5"
                                                    : "border-muted/50"
                                            )}
                                            onClick={() => handleSelectReport(report)}
                                        >
                                            <CardContent className="p-4">
                                                <div className="flex items-start gap-3">
                                                    {/* Thumbnail / Icon */}
                                                    <div className="shrink-0">
                                                        {report.file_path ? (
                                                            report.file_type === "pdf" ? (
                                                                <div className="relative group">
                                                                    <div className="h-14 w-14 bg-red-50 rounded-lg flex items-center justify-center border border-red-200">
                                                                        <FileText className="h-7 w-7 text-red-500" />
                                                                    </div>
                                                                    <button
                                                                        onClick={(e) => handleDeleteFile(report.id, e)}
                                                                        className="absolute -top-1.5 -right-1.5 h-5 w-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 shadow-sm"
                                                                        title="Remove file"
                                                                    >
                                                                        <X className="h-3 w-3" />
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <div className="relative group">
                                                                    <img
                                                                        src={`${API}${report.file_path}`}
                                                                        alt={report.filename}
                                                                        className="h-14 w-14 rounded-lg object-cover border cursor-pointer hover:opacity-80 transition-opacity"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setViewerImage(`${API}${report.file_path}`);
                                                                        }}
                                                                    />
                                                                    <button
                                                                        onClick={(e) => handleDeleteFile(report.id, e)}
                                                                        className="absolute -top-1.5 -right-1.5 h-5 w-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 shadow-sm"
                                                                        title="Remove file"
                                                                    >
                                                                        <X className="h-3 w-3" />
                                                                    </button>
                                                                </div>
                                                            )
                                                        ) : (
                                                            <div className="h-14 w-14 bg-muted rounded-lg flex items-center justify-center">
                                                                <ClipboardList className="h-6 w-6 text-muted-foreground/50" />
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Info */}
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <h3 className="font-semibold text-sm truncate">{report.report_name}</h3>
                                                            <button
                                                                onClick={(e) => handleDeleteReport(report.id, e)}
                                                                className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded shrink-0"
                                                                title="Delete report"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground mt-0.5">
                                                            {new Date(report.upload_date).toLocaleDateString("en-IN", {
                                                                day: "numeric", month: "short", year: "numeric"
                                                            })}
                                                        </p>
                                                        <div className="mt-1.5 flex items-center gap-2">
                                                            <span className={cn(
                                                                "text-[10px] px-2 py-0.5 rounded-full font-medium",
                                                                report.report_type.toLowerCase().includes("blood")
                                                                    ? "bg-red-100 text-red-600"
                                                                    : report.report_type.toLowerCase().includes("mri")
                                                                        ? "bg-blue-100 text-blue-600"
                                                                        : report.report_type.toLowerCase().includes("ct")
                                                                            ? "bg-purple-100 text-purple-600"
                                                                            : "bg-secondary text-secondary-foreground"
                                                            )}>
                                                                {report.report_type}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </motion.div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT COLUMN: Analysis Panel */}
                <div className="flex-1 w-full lg:w-3/5 sticky top-8">
                    {detailLoading ? (
                        <div className="flex flex-col items-center justify-center min-h-[400px] text-muted-foreground">
                            <Loader2 className="h-8 w-8 animate-spin mb-3" />
                            <p className="text-sm">Loading report details...</p>
                        </div>
                    ) : (
                        <ReportAnalysisPanel report={selectedReport} />
                    )}
                </div>
            </div>
        </div>
    );
}
