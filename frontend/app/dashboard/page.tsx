"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { User, FileText, Calendar, AlertTriangle, Pill, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { API } from "@/lib/api";

type PatientProfile = {
    name: string;
    age: string;
    allergies: string[];
    conditions: string[];
};

type Prescription = {
    id: number;
    filename: string;
    upload_date: string;
    medicines: any[];
    image_url?: string;
};

export default function DashboardPage() {
    const [profile, setProfile] = useState<PatientProfile | null>(null);
    const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);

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
            } else {
                alert("Failed to delete prescription");
            }
        } catch (error) {
            console.error("Error deleting prescription:", error);
        }
    };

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

            <div>
                <h1 className="text-3xl font-bold tracking-tight">Dashboard Overview</h1>
                <p className="text-muted-foreground mt-2">
                    Welcome back{profile?.name ? `, ${profile.name}` : ""}. Here is your health summary.
                </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* User Profile Section */}
                <Card className="h-fit">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <User className="h-5 w-5 text-primary" />
                            Patient Profile
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {profile ? (
                            <>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <div className="text-sm font-medium text-muted-foreground">Name</div>
                                        <div className="text-lg font-medium">{profile.name}</div>
                                    </div>
                                    <div>
                                        <div className="text-sm font-medium text-muted-foreground">Age</div>
                                        <div className="text-lg font-medium">{profile.age} years</div>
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

                {/* Recent Prescriptions Section */}
                <Card className="h-fit">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="h-5 w-5 text-primary" />
                            Recent Prescriptions
                        </CardTitle>
                        <CardDescription>History of uploaded and analyzed prescriptions.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {prescriptions.length > 0 ? (
                            <div className="space-y-4">
                                {prescriptions.map((script) => (
                                    <div
                                        key={script.id}
                                        className="flex items-start gap-4 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors cursor-pointer group"
                                        onClick={() => script.image_url && setSelectedImage(script.image_url)}
                                    >
                                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary mt-1 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                            <Pill className="h-5 w-5" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="font-medium truncate hover:underline underline-offset-4 decoration-primary">
                                                    {script.filename}
                                                </p>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-xs text-muted-foreground whitespace-nowrap flex items-center gap-1">
                                                        <Calendar className="h-3 w-3" />
                                                        {new Date(script.upload_date).toLocaleDateString()}
                                                    </span>
                                                    <button
                                                        onClick={(e) => handleDelete(script.id, e)}
                                                        className="text-muted-foreground hover:text-destructive p-1 rounded-md hover:bg-destructive/10 transition-colors"
                                                        title="Delete Prescription"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </div>
                                            <p className="text-sm text-muted-foreground mt-1">{script.medicines.length} medicines identified</p>
                                            <div className="flex flex-wrap gap-1 mt-2">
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
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-12 border-2 border-dashed rounded-lg">
                                <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                                <h3 className="font-medium">No prescriptions yet</h3>
                                <p className="text-sm text-muted-foreground mt-1 mb-4">Upload your first prescription to get started.</p>
                                <a href="/dashboard/prescription" className="text-primary hover:underline text-sm font-medium">
                                    Upload Prescription &rarr;
                                </a>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
