"use client"

import Image from "next/image"
import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

type Mode = "signin" | "signup" | "check-email"

export default function SignOn() {
  const [mode, setMode] = useState<Mode>("signin")
  const [screenName, setScreenName] = useState("")
  const [emailOrUsername, setEmailOrUsername] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [registrationsClosed, setRegistrationsClosed] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const checkUserCount = async () => {
    const res = await fetch("/api/user-count")
    const data = await res.json()
    return data.isFull
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    let loginEmail = emailOrUsername

    // If not an email, look up the user's email by username
    if (!emailOrUsername.includes("@")) {
      const { data: userData, error: lookupError } = await supabase
        .from("users")
        .select("email")
        .ilike("username", emailOrUsername)
        .single()

      if (lookupError || !userData) {
        setError("Screen Name not found")
        setLoading(false)
        return
      }
      loginEmail = userData.email
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password,
    })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    router.push("/app")
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    const isFull = await checkUserCount()
    if (isFull) {
      setRegistrationsClosed(true)
      setLoading(false)
      return
    }

    if (!screenName.trim()) {
      setError("Screen Name is required")
      setLoading(false)
      return
    }

    if (screenName.length < 3 || screenName.length > 16) {
      setError("Screen Name must be 3-16 characters")
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: screenName,
        },
      },
    })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    // Show check email message
    setMode("check-email")
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="aim-window w-full max-w-[340px]">
        <div className="aim-window-title">
          <span>Sign On</span>
          <div className="aim-window-controls">
            <button className="aim-window-btn">−</button>
            <button className="aim-window-btn">□</button>
            <button className="aim-window-btn">×</button>
          </div>
        </div>

        <div className="p-4">
          <div className="aim-inset p-6 mb-4 flex flex-col items-center">
            <Image
              src="/images/assets/logo.png"
              alt="MAIM Logo"
              width={80}
              height={80}
              priority
            />
            <h1
              className="text-2xl font-bold mt-2"
              style={{ color: "#000080", fontFamily: "Impact, sans-serif" }}
            >
              MAIM
            </h1>
            <p className="text-xs text-gray-600">
              Millennial American Instant Messenger
            </p>
          </div>

          {registrationsClosed ? (
            <div className="aim-inset p-4 text-center">
              <p className="font-bold text-red-600">Registrations Closed</p>
              <p className="text-xs mt-2">
                MAIM is limited to 100 users. Check back later!
              </p>
            </div>
          ) : mode === "check-email" ? (
            <div className="aim-inset p-4 text-center">
              <p className="font-bold" style={{ color: "#000080" }}>Check Your Email!</p>
              <p className="text-xs mt-2">
                We sent a verification link to <strong>{email}</strong>
              </p>
              <p className="text-xs mt-2">
                Click the link to activate your screen name.
              </p>
              <button
                type="button"
                className="aim-button mt-4"
                onClick={() => {
                  setMode("signin")
                  setEmail("")
                  setPassword("")
                  setScreenName("")
                }}
              >
                Back to Sign On
              </button>
            </div>
          ) : (
            <form onSubmit={mode === "signin" ? handleSignIn : handleSignUp}>
              {mode === "signup" && (
                <div className="mb-3">
                  <label className="block mb-1 underline">Screen Name</label>
                  <input
                    type="text"
                    value={screenName}
                    onChange={(e) => setScreenName(e.target.value)}
                    className="aim-input w-full"
                    placeholder="CoolDude99"
                    maxLength={16}
                  />
                </div>
              )}

              {mode === "signup" && (
                <div className="mb-3">
                  <label className="block mb-1 underline">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="aim-input w-full"
                    placeholder="you@email.com"
                  />
                </div>
              )}

              {mode === "signin" && (
                <div className="mb-3">
                  <label className="block mb-1 underline">Screen Name</label>
                  <input
                    type="text"
                    value={emailOrUsername}
                    onChange={(e) => setEmailOrUsername(e.target.value)}
                    className="aim-input w-full"
                    placeholder="CoolDude99"
                  />
                </div>
              )}

              <div className="mb-3">
                <label className="block mb-1 underline">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="aim-input w-full"
                />
              </div>

              <div className="mb-4 flex items-center gap-2">
                <input type="checkbox" className="aim-checkbox" id="savePass" />
                <label htmlFor="savePass" className="text-xs">
                  Save password
                </label>
              </div>

              {error && (
                <div className="mb-3 p-2 bg-red-100 border border-red-400 text-red-700 text-xs">
                  {error}
                </div>
              )}

              <div className="flex gap-2 justify-center">
                <button type="button" className="aim-button">
                  Help
                </button>
                <button
                  type="button"
                  className="aim-button"
                  onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                >
                  {mode === "signin" ? "New User" : "Sign In"}
                </button>
                <button
                  type="submit"
                  className="aim-button aim-button-primary"
                  disabled={loading}
                >
                  {loading ? "..." : mode === "signin" ? "Sign On" : "Register"}
                </button>
              </div>
            </form>
          )}

          <p className="text-center text-xs mt-4 text-gray-500">v1.0.0</p>
        </div>
      </div>
    </div>
  )
}
