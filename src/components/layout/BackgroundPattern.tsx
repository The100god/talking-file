"use client";

export default function BackgroundPattern() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none overflow-hidden"
      style={{
        backgroundColor: "#0a1e2b",
        backgroundImage: [
          "radial-gradient(circle at 18% 18%, rgba(102, 217, 255, 0.16), transparent 42%)",
          "radial-gradient(circle at 82% 28%, rgba(56, 189, 248, 0.12), transparent 40%)",
          "radial-gradient(circle at 50% 85%, rgba(16, 185, 129, 0.10), transparent 48%)",
          "linear-gradient(180deg, #0a1e2b 0%, #1a3b4a 50%, #092934 90%, #032630 100%)",
        ].join(", "),
      }}
    >
      {/* Subtle pure-CSS grain texture compatible with all mobile browsers */}
      <div
        className="w-full h-full opacity-[0.06]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.65) 0.7px, transparent 0.7px)",
          backgroundSize: "14px 14px",
        }}
      />
    </div>
  );
}
