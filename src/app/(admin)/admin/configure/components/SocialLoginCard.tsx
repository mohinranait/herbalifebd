"use client";

import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { FacebookIcon, GoogleIcon } from "@/components/shared/SocialIcons";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import handleErrors, { ErrorResponse } from "@/lib/handle-error";
import type { SocialProvider } from "@/lib/social-login";
import type { SocialLoginConfig } from "@/lib/social-login-keys";
import { useCreateConfigMutation } from "@/redux/service/config";
import { ConfigCard } from "./ConfigCard";

const PROVIDERS = {
  google: {
    title: "Google Login",
    icon: <GoogleIcon className="w-8 h-8" />,
    idLabel: "Client ID",
    secretLabel: "Client Secret",
    console: "Google Cloud Console",
    consoleUrl: "https://console.cloud.google.com/auth/clients",
    callbackLabel: "Authorized redirect URI",
    publishing: "Until you publish the app there (Audience → Publish app), only its test users can log in.",
  },
  facebook: {
    title: "Facebook Login",
    icon: <FacebookIcon className="w-8 h-8 text-[#1877F2]" />,
    idLabel: "App ID",
    secretLabel: "App Secret",
    console: "Meta for Developers",
    consoleUrl: "https://developers.facebook.com/apps",
    callbackLabel: "Valid OAuth Redirect URI",
    publishing: "Until you publish the app there, only people with a role in it can log in.",
  },
} as const;

function CopyRow({ label, value }: { label: string; value: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Could not copy. Please select the address and copy it.");
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-foreground/80">{label}</Label>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 rounded-md border border-border/30 bg-secondary/10 p-3 text-xs break-all">{value}</code>
        <Button type="button" variant="outline" size="icon" onClick={copy} aria-label={`Copy ${label}`}>
          <Copy className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

/** The keys for the login with Google or Facebook, and what has to be entered over there. */
export function SocialLoginCard({ provider, config }: { provider: SocialProvider; config: SocialLoginConfig }) {
  const [saveConfig, { isLoading }] = useCreateConfigMutation();
  const about = PROVIDERS[provider];
  const shop = new URL(config.callbackUrl);
  const isLocal = ["localhost", "127.0.0.1"].includes(shop.hostname);

  const save = async (change: { data?: Record<string, string>; status?: boolean }) => {
    try {
      const { message, warning } = await saveConfig({ section: provider, ...change }).unwrap();
      if (warning) toast.warning(warning);
      else toast.success(message);
      return true;
    } catch (error) {
      handleErrors(error as ErrorResponse);
      return false;
    }
  };

  const savedSecret = config.secretLost
    ? "Saved on a server with another JWT_SECRET. Please enter it again."
    : config.secretEnd && `••••••••••${config.secretEnd}`;

  return (
    <ConfigCard
      title={about.title}
      icon={about.icon}
      fields={[
        { name: "id", label: about.idLabel, type: "text", value: config.id },
        { name: "secret", label: about.secretLabel, type: "password", value: "", saved: savedSecret },
      ]}
      status={config.status}
      onStatusChange={(status) => save({ status })}
      onSave={(data) => save({ data })}
      isSaving={isLoading}
    >
      <CopyRow label={about.callbackLabel} value={config.callbackUrl} />
      {provider === "facebook" && <CopyRow label="Privacy policy and data deletion URL" value={`${shop.origin}/privacy-policy`} />}

      <div className="space-y-2 text-xs text-muted-foreground">
        {isLocal && (
          <p className="text-amber-600">
            These addresses are of this computer. On the live site set NEXT_PUBLIC_BASE_URL to your domain, and they change
            with it.
          </p>
        )}
        {config.fromEnv && <p>These keys come from the .env file. Press Edit and Save to keep them here instead.</p>}
        <p>
          Get the keys at{" "}
          <a href={about.consoleUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-foreground underline">
            {about.console} <ExternalLink className="w-3 h-3" />
          </a>{" "}
          and enter the address above there. {about.publishing}
        </p>
      </div>
    </ConfigCard>
  );
}
