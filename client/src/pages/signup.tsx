import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Landmark, CheckCircle } from "lucide-react";
import { GoogleSignInButton } from "@/components/google-signin-button";

export default function Signup() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-lg bg-primary flex items-center justify-center mb-2">
            <Landmark className="w-6 h-6 text-primary-foreground" />
          </div>
          <CardTitle className="text-2xl" data-testid="text-signup-title">Create Your Account</CardTitle>
          <CardDescription>Free access to all civic intelligence tools</CardDescription>
          <Badge variant="secondary" className="mx-auto" data-testid="badge-free">
            <CheckCircle className="w-3 h-3 mr-1" />
            100% Free — No Credit Card Required
          </Badge>
        </CardHeader>
        <CardContent>
          <GoogleSignInButton label="Sign up with Google" />
          <p className="mt-4 text-center text-xs text-muted-foreground leading-relaxed">
            By continuing you agree to our{" "}
            <Link href="/terms" className="text-primary hover:underline" data-testid="link-terms">
              Terms of Service
            </Link>
            .
          </p>
          <div className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary hover:underline p-1" data-testid="link-login">
              Sign in
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
