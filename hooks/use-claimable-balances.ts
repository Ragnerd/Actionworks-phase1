"use client"

import { useState } from "react"

export interface ClaimableBalance {
  id: string
  amount: string
  asset: string
  assetIssuer: string
  sponsor?: string
}

export function useClaimableBalances(
  secretKey: string,
  network: "public" | "testnet"
) {
  const [balances, setBalances] = useState<ClaimableBalance[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const loadBalances = async (): Promise<ClaimableBalance[]> => {
    setLoading(true)
    setError("")

    try {
      const response = await fetch("/api/claimable/load", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secretKey, network }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data?.error || "Failed to load claimable balances")
      }

      // Support both response shapes:
      // 1) { balances: [...] }
      // 2) [ ... ]
      const balances: ClaimableBalance[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.balances)
        ? data.balances
        : []

      setBalances(balances)
      return balances
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load balances"
      setError(message)
      setBalances([])
      return []
    } finally {
      setLoading(false)
    }
  }

  return { balances, loading, error, loadBalances }
}
