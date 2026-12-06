import { createContext, useContext, type ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { User } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

type SafeUser = Omit<User, "password">;

interface SignupData {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  password: string;
  acceptedTerms: boolean;
}

interface AuthContextType {
  user: SafeUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (data: SignupData) => Promise<void>;
  logout: () => Promise<void>;
  hasAccess: boolean;
  subscriptionStatus: string | null;
  trialEnd: string | null;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();

  const { data: authData, isLoading } = useQuery<{ user: SafeUser } | null>({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (res.status === 401) return null;
      if (!res.ok) throw new Error("Failed to fetch user");
      return res.json();
    },
    staleTime: Infinity,
    retry: false,
  });

  const user = authData?.user ?? null;

  const hasAccess = !!user;

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const res = await apiRequest("POST", "/api/auth/login", { email, password });
      return res.json();
    },
    onSuccess: (data: { user: SafeUser }) => {
      queryClient.setQueryData(["/api/auth/me"], data);
    },
    onError: (error: Error) => {
      let msg = error.message.replace(/^\d+:\s*/, "");
      try {
        const parsed = JSON.parse(msg);
        msg = parsed.error || msg;
      } catch {}
      toast({ title: "Login failed", description: msg, variant: "destructive" });
    },
  });

  const signupMutation = useMutation({
    mutationFn: async (data: SignupData) => {
      const res = await apiRequest("POST", "/api/auth/signup", data);
      return res.json();
    },
    onSuccess: (data: { user: SafeUser }) => {
      queryClient.setQueryData(["/api/auth/me"], data);
    },
    onError: (error: Error) => {
      let msg = error.message.replace(/^\d+:\s*/, "");
      try {
        const parsed = JSON.parse(msg);
        msg = parsed.error || msg;
      } catch {}
      toast({ title: "Signup failed", description: msg, variant: "destructive" });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/logout");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login: async (email, password) => { await loginMutation.mutateAsync({ email, password }); },
        signup: async (data) => { await signupMutation.mutateAsync(data); },
        logout: async () => { await logoutMutation.mutateAsync(); },
        hasAccess,
        subscriptionStatus: null,
        trialEnd: null,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
