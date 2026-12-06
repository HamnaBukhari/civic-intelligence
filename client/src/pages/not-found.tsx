import { Button } from "@/components/ui/button";
import { MapPinOff, Home, ArrowLeft, Search } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";

export default function NotFound() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-[80vh] w-full flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="flex justify-center">
          <div className="w-20 h-20 rounded-2xl bg-muted flex items-center justify-center">
            <MapPinOff className="w-10 h-10 text-muted-foreground" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-6xl font-bold tracking-tight text-primary" data-testid="text-404-heading">
            404
          </h1>
          <h2 className="text-xl font-semibold" data-testid="text-404-title">
            Page Not Found
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto" data-testid="text-404-description">
            The page you're looking for doesn't exist or may have been moved.
            Let's get you back on track.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Button
            onClick={() => window.history.back()}
            variant="outline"
            className="w-full sm:w-auto gap-2"
            data-testid="button-404-go-back"
          >
            <ArrowLeft className="w-4 h-4" />
            Go Back
          </Button>

          {user ? (
            <Link href="/dashboard">
              <Button className="w-full sm:w-auto gap-2" data-testid="button-404-home">
                <Home className="w-4 h-4" />
                Back to Dashboard
              </Button>
            </Link>
          ) : (
            <Link href="/">
              <Button className="w-full sm:w-auto gap-2" data-testid="button-404-home">
                <Home className="w-4 h-4" />
                Back to Home
              </Button>
            </Link>
          )}
        </div>

        {user && (
          <div className="pt-4">
            <Link href="/research">
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary cursor-pointer transition-colors" data-testid="link-404-research">
                <Search className="w-3.5 h-3.5" />
                Try searching with the AI Research Engine
              </span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
