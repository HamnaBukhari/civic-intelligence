import { useState } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Landmark } from "lucide-react";
import { GoogleSignInButton } from "@/components/google-signin-button";

export default function Login() {
  const [error] = useState(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("error") === "google") {
      return "Google sign-in failed. Please try again.";
    }
    return "";
  });

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-lg bg-primary flex items-center justify-center mb-2">
            <Landmark className="w-6 h-6 text-primary-foreground" />
          </div>
          <CardTitle className="text-2xl" data-testid="text-login-title">Welcome Back</CardTitle>
          <CardDescription>Sign in to your GadsdenOne AI account</CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-md mb-4" data-testid="text-login-error">
              {error}
            </div>
          )}
          <GoogleSignInButton label="Sign in with Google" />
          <div className="mt-6 text-center text-sm text-muted-foreground">
            New to GadsdenOne AI?{" "}
            <Link href="/signup" className="text-primary hover:underline p-1" data-testid="link-signup">
              Sign up with Google
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
