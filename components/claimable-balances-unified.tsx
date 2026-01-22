"use client";

import { useState, useEffect, useRef } from "react";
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

interface UnifiedClaimableBalancesProps {
  secretKey: string;
  network: "public" | "testnet";
}

export default function UnifiedClaimableBalances({
  secretKey,
  network,
}: UnifiedClaimableBalancesProps) {
  const { balances, loading, error, loadBalances } = useClaimableBalances(
    secretKey,
    network
  );

  const [processing, setProcessing] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Prevent duplicate auto-loads
  const hasLoadedRef = useRef(false);

  /* ---------------- AUTO LOAD (FIXED) ---------------- */
  useEffect(() => {
    if (!secretKey) return;
    if (hasLoadedRef.current) return;

    hasLoadedRef.current = true;

    (async () => {
      await loadBalances();
    })();
  }, [secretKey, network]); // CORRECT dependency array

  /* ---------------- MANUAL LOAD ---------------- */
  const handleLoad = async () => {
    setSuccessMessage("");
    setErrorMessage("");
    const result = await loadBalances();
    setSuccessMessage(`Loaded ${result.length} claimable balances`);
    setSelected(new Set());
  };

  /* ---------------- SELECTION ---------------- */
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

  /* ---------------- SINGLE ACTION ---------------- */
  const handleProcess = async (
    balanceId: string,
    action: "claim" | "reject"
  ) => {
    setProcessing(balanceId);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const res = await fetch(`/api/claimable/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secretKey, network, balanceId }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Action failed");

      setSuccessMessage(`Successfully ${action}ed balance`);
      await handleLoad();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Action failed");
    } finally {
      setProcessing(null);
    }
  };

  /* ---------------- BULK ACTION ---------------- */
  const handleBulkProcess = async () => {
    if (selected.size === 0) return;

    setBulkProcessing(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      for (const b of balances.filter((x) => selected.has(x.id))) {
        await fetch(`/api/claimable/claim`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ secretKey, network, balanceId: b.id }),
        });
      }

      setSuccessMessage(`Processed ${selected.size} balances`);
      setSelected(new Set());
      await handleLoad();
    } catch {
      setErrorMessage("Bulk processing failed");
    } finally {
      setBulkProcessing(false);
    }
  };

  /* ---------------- UI ---------------- */
  return (
    <Card>
      <CardHeader>
        <CardTitle>Manage Claimable Balances</CardTitle>
        <CardDescription>
          Claim or reject pending claimable balances
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {successMessage && (
          <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg text-sm">
            {successMessage}
          </div>
        )}

        {(errorMessage || error) && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{errorMessage || error}</AlertDescription>
          </Alert>
        )}

        <Button onClick={handleLoad} disabled={loading} className="w-full">
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Loading balances...
            </>
          ) : (
            "Reload Balances"
          )}
        </Button>

        {balances.length > 0 && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-sm">
                Found {balances.length} claimable balances
              </p>
              <Button
                size="sm"
                onClick={handleBulkProcess}
                disabled={bulkProcessing || selected.size === 0}
              >
                Process Selected
              </Button>
            </div>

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
                  <div className="flex-1 font-mono text-sm">
                    {b.amount} {b.asset}
                  </div>
                  <Button
                    size="sm"
                    disabled={processing === b.id}
                    onClick={() => handleProcess(b.id, "claim")}
                  >
                    {processing === b.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={processing === b.id}
                    onClick={() => handleProcess(b.id, "reject")}
                  >
                    <X className="h-4 w-4" />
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
