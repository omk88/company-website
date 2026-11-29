import NewsletterSubscriptionForm from "./NewsletterSubscriptionForm";

export function BlogCTA() {
  return (
    <div
      style={{
        backgroundImage: "url('/StayConnected.svg')",
        backgroundSize: "100% auto",
        backgroundPosition: "top",
      }}
      className="my-12 p-8 rounded-2xl overflow-hidden bg-zinc-50 dark:bg-zinc-900/40 bg-no-repeat border border-zinc-200/80 dark:border-zinc-800 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-6"
    >
      <div className="text-left space-y-1 max-w-md">
        <h3 className="text-3xl md:text-2xl font-bold tracking-tight text-white dark:text-zinc-100">
          Stay Connected
        </h3>
        <p className="text-zinc-200 dark:text-zinc-400 text-lg md:text-sm">
          Get notified whenever we publish new articles, insights, guides and product updates.
        </p>
      </div>

      <div className="w-full sm:w-auto shrink-0">
        <NewsletterSubscriptionForm />
      </div>
    </div>
  );
}