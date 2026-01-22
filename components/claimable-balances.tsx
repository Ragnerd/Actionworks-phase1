"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertCircle, Loader2, Check, X } from "lucide-react";
import { useClaimableBalances } from "@/hooks/use-claimable-balances";

interface ClaimableBalancesProps {
  secretKey: string;
  network: "public" | "testnet";
  mode: "claim" | "reject";
}

export default function ClaimableBalances({
  secretKey,
  network,
  mode,
}: ClaimableBalancesProps) {
  const { balances, loading, error, loadBalances } = useClaimableBalances(
    secretKey,
    network
  );

  const [processing, setProcessing] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // ✅ Auto-load when tab opens or network changes
  useEffect(() => {
    if (secretKey) {
      loadBalances();
    }
  }, [secretKey, network]);

  const handleLoad = async () => {
    const result = await loadBalances();
    setSuccessMessage(`Loaded ${result.length} claimable balances`);
    setSelected(new Set());
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelected(
      selected.size === balances.length
        ? new Set()
        : new Set(balances.map((b) => b.id))
    );
  };

  const handleProcess = async (balanceId: string) => {
    setProcessing(balanceId);
    const action = mode === "claim" ? "claim" : "reject";

    try {
      const res = await fetch(`/api/claimable/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secretKey, network, balanceId }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Action failed");

      setSuccessMessage(`Successfully ${mode}ed balance`);
      await handleLoad();
    } catch (err) {
      console.error(err);
    } finally {
      setProcessing(null);
    }
  };

  const handleBulkProcess = async () => {
    if (selected.size === 0) return;

    setBulkProcessing(true);
    const action = mode === "claim" ? "claim" : "reject";

    try {
      for (const balance of balances.filter((b) => selected.has(b.id))) {
        await fetch(`/api/claimable/${action}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            secretKey,
            network,
            balanceId: balance.id,
          }),
        });
      }

      setSuccessMessage(
        `${mode === "claim" ? "Claimed" : "Rejected"} ${selected.size} balance${
          selected.size !== 1 ? "s" : ""
        }`
      );

      setSelected(new Set());
      await handleLoad();
    } finally {
      setBulkProcessing(false);
    }
  };

  const title =
    mode === "claim" ? "Claim Claimable Balances" : "Reject Claimable Balances";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {mode === "claim"
            ? "Claim pending claimable balances"
            : "Reject pending claimable balances"}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {successMessage && (
          <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg text-sm">
            {successMessage}
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Button onClick={handleLoad} disabled={loading} className="w-full">
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Loading Balances...
            </>
          ) : (
            "Reload Balances"
          )}
        </Button>

        {balances.length > 0 && (
          <>
            {selected.size > 0 && (
              <Button
                onClick={handleBulkProcess}
                disabled={bulkProcessing}
                variant={mode === "claim" ? "default" : "destructive"}
              >
                {bulkProcessing ? "Processing..." : "Process Selected"}
              </Button>
            )}

            <div className="space-y-2">
              {balances.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center gap-3 p-3 border rounded-lg"
                >
                  <Checkbox
                    checked={selected.has(b.id)}
                    onCheckedChange={() => toggleSelect(b.id)}
                  />
                  <div className="flex-1">
                    <p className="font-mono text-sm">
                      {b.amount} {b.asset}
                    </p>
                    <p className="text-xs text-muted-foreground font-mono">
                      {b.id.slice(0, 14)}...{b.id.slice(-6)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    disabled={processing === b.id}
                    onClick={() => handleProcess(b.id)}
                    variant={mode === "claim" ? "default" : "destructive"}
                  >
                    {processing === b.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : mode === "claim" ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <X className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && balances.length === 0 && !error && (
          <p className="text-center text-muted-foreground">
            No claimable balances found
          </p>
        )}
      </CardContent>
    </Card>
  );
}
