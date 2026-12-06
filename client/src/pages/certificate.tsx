import { useQuery } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Printer, Award, Linkedin, Facebook, Share2, Link2, Check } from "lucide-react";
import { useState } from "react";
import logoPath from "@assets/gadsdenone-logo.png";
import type { CourseCertificate } from "@shared/schema";

interface CertificateView extends CourseCertificate {
  courseTitle: string;
  courseLevel: string;
  recipientName: string;
}

const LEVEL_LABELS: Record<string, string> = {
  beginner: "Beginner Level",
  intermediate: "Intermediate Level",
  advanced: "Advanced Level",
};

const SITE_URL = "https://gadsdenone.ai/";

function ShareSection({ cert }: { cert: CertificateView }) {
  const [copied, setCopied] = useState(false);

  const shareText = `I just earned a Certificate of Completion in "${cert.courseTitle}" from GadsdenOne AI — Gadsden County's free civic intelligence platform with free AI skills courses. (Verification code: ${cert.certificateCode})`;
  const issued = new Date(cert.issuedAt);

  // LinkedIn "Add to profile" deep link — adds the certification to the
  // Licenses & Certifications section, great visibility for the platform.
  const linkedInAddUrl =
    "https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME" +
    `&name=${encodeURIComponent(cert.courseTitle + " — GadsdenOne AI")}` +
    `&organizationName=${encodeURIComponent("GadsdenOne AI")}` +
    `&issueYear=${issued.getFullYear()}` +
    `&issueMonth=${issued.getMonth() + 1}` +
    `&certUrl=${encodeURIComponent(SITE_URL)}` +
    `&certId=${encodeURIComponent(cert.certificateCode)}`;

  const links = [
    {
      label: "Add to LinkedIn profile",
      icon: Linkedin,
      href: linkedInAddUrl,
      testId: "button-share-linkedin-profile",
    },
    {
      label: "Share on LinkedIn",
      icon: Share2,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(SITE_URL)}`,
      testId: "button-share-linkedin",
    },
    {
      label: "Share on Facebook",
      icon: Facebook,
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(SITE_URL)}&quote=${encodeURIComponent(shareText)}`,
      testId: "button-share-facebook",
    },
    {
      label: "Share on X",
      icon: Share2,
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(SITE_URL)}`,
      testId: "button-share-x",
    },
    {
      label: "WhatsApp",
      icon: Share2,
      href: `https://wa.me/?text=${encodeURIComponent(shareText + " " + SITE_URL)}`,
      testId: "button-share-whatsapp",
    },
  ];

  const copyShareText = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${SITE_URL}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (e.g. insecure context) — ignore.
    }
  };

  return (
    <div className="print:hidden space-y-3 pb-8">
      <div className="text-center space-y-1">
        <h2 className="text-sm font-semibold">Share your achievement</h2>
        <p className="text-xs text-muted-foreground">
          Let your network know — and help more Gadsden County neighbors discover free AI courses.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {links.map((l) => (
          <Button key={l.label} asChild size="sm" variant="outline" data-testid={l.testId}>
            <a href={l.href} target="_blank" rel="noopener noreferrer">
              <l.icon className="w-4 h-4 mr-1.5" />
              {l.label}
            </a>
          </Button>
        ))}
        <Button size="sm" variant="outline" onClick={copyShareText} data-testid="button-copy-share-text">
          {copied ? <Check className="w-4 h-4 mr-1.5 text-green-600" /> : <Link2 className="w-4 h-4 mr-1.5" />}
          {copied ? "Copied!" : "Copy share text"}
        </Button>
      </div>
    </div>
  );
}

export default function CertificatePage() {
  const [, params] = useRoute("/certificates/:code");
  const code = params?.code ?? "";

  const { data: cert, isLoading } = useQuery<CertificateView>({
    queryKey: ["/api/certificates", code],
    queryFn: async () => {
      const res = await fetch(`/api/certificates/${encodeURIComponent(code)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Certificate not found");
      return res.json();
    },
    enabled: code.length > 0,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-8">
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!cert) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-10 text-center space-y-3">
          <p className="text-sm text-muted-foreground">Certificate not found.</p>
          <Button asChild variant="outline" size="sm">
            <Link href="/learn"><ArrowLeft className="w-4 h-4 mr-1" /> Back to journey</Link>
          </Button>
        </div>
      </div>
    );
  }

  const issued = new Date(cert.issuedAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="h-full overflow-y-auto print:overflow-visible">
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
        <div className="flex items-center justify-between print:hidden">
          <Button asChild variant="ghost" size="sm" data-testid="button-back-to-learn">
            <Link href="/learn"><ArrowLeft className="w-4 h-4 mr-1" /> Journey</Link>
          </Button>
          <Button size="sm" onClick={() => window.print()} data-testid="button-print-certificate">
            <Printer className="w-4 h-4 mr-1" /> Print / save as PDF
          </Button>
        </div>

        {/* Certificate document */}
        <div
          className="bg-white text-slate-900 rounded-lg shadow-lg border-[3px] border-[#0A2540] p-2 print:shadow-none print:border-2"
          data-testid="card-certificate-document"
        >
          <div className="border border-[#C9A227] rounded-md px-6 py-10 md:px-12 md:py-14 text-center relative overflow-hidden">
            {/* Watermark */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04]">
              <img src={logoPath} alt="" className="w-2/3 max-w-md" />
            </div>

            <div className="relative space-y-6">
              <img src={logoPath} alt="GadsdenOne AI" className="h-16 md:h-20 mx-auto" />

              <div className="space-y-1">
                <div className="text-[11px] md:text-xs uppercase tracking-[0.35em] text-[#C9A227] font-semibold">
                  Certificate of Completion
                </div>
                <div className="w-24 h-px bg-[#C9A227] mx-auto" />
              </div>

              <div className="space-y-2">
                <p className="text-xs md:text-sm text-slate-500 italic">This certifies that</p>
                <p className="text-3xl md:text-4xl font-serif font-bold text-[#0A2540]" data-testid="text-recipient-name">
                  {cert.recipientName}
                </p>
                <p className="text-xs md:text-sm text-slate-500 italic">has successfully completed the course</p>
              </div>

              <div className="space-y-1">
                <p className="text-xl md:text-2xl font-semibold text-[#0A2540]" data-testid="text-certificate-course">
                  {cert.courseTitle}
                </p>
                {LEVEL_LABELS[cert.courseLevel] && (
                  <p className="text-xs uppercase tracking-widest text-slate-500">{LEVEL_LABELS[cert.courseLevel]}</p>
                )}
              </div>

              <div className="flex items-center justify-center gap-3 text-slate-400">
                <div className="w-16 h-px bg-slate-300" />
                <Award className="w-6 h-6 text-[#C9A227]" />
                <div className="w-16 h-px bg-slate-300" />
              </div>

              <div className="grid grid-cols-2 gap-6 max-w-md mx-auto pt-2 text-left">
                <div className="border-t border-slate-300 pt-2">
                  <p className="text-sm font-medium text-[#0A2540]">{issued}</p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Date of Completion</p>
                </div>
                <div className="border-t border-slate-300 pt-2">
                  <p className="text-sm font-medium text-[#0A2540]">GadsdenOne AI</p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Skill Development Journey</p>
                </div>
              </div>

              <p className="text-[10px] text-slate-400 font-mono pt-2" data-testid="text-verification-code">
                Verification code: {cert.certificateCode}
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground text-center print:hidden">
          Tip: use "Print / save as PDF" and choose landscape orientation for the best result.
        </p>

        <ShareSection cert={cert} />
      </div>
    </div>
  );
}
