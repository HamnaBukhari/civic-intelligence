import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { SiGoogle } from "react-icons/si";

export function GoogleSignInButton({ label = "Continue with Google" }: { label?: string }) {
  const { data } = useQuery<{ google: boolean }>({
    queryKey: ["/api/auth/providers"],
    staleTime: Infinity,
  });

  if (!data?.google) return null;

  return (
    <Button
      type="button"
      variant="outline"
      className="w-full h-12 text-base"
      onClick={() => {
        window.location.href = "/api/auth/google";
      }}
      data-testid="button-google-signin"
    >
      <SiGoogle className="w-4 h-4 mr-2" />
      {label}
    </Button>
  );
}
