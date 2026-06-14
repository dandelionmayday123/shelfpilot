import type { TranslationKey } from "./zh";

export const en: Record<TranslationKey, string> = {
  // Greeting
  "greeting.hello": "Hello there!",
  "greeting.help": "How can I help you today?",

  // Chat header
  "chat.newChat": "New Chat",

  // Sidebar
  "sidebar.title": "跨境智能体",
  "sidebar.workspace": "Workspace",
  "sidebar.chats": "Chats",
  "sidebar.recentChats": "Recent chats",
  "sidebar.deleteAll": "Delete All Chats",
  "sidebar.deleteAllConfirmTitle": "Delete all chats?",
  "sidebar.deleteAllConfirmDesc":
    "This action cannot be undone. This will permanently delete all your chats and remove them from our servers.",
  "sidebar.cancel": "Cancel",
  "sidebar.deleteAllConfirm": "Delete All",

  // History
  "history.today": "Today",
  "history.yesterday": "Yesterday",
  "history.last7days": "Last 7 days",
  "history.last30days": "Last 30 days",
  "history.older": "Older than last month",
  "history.loginPrompt": "Login to save and revisit previous chats!",
  "history.empty":
    "Your conversations will appear here once you start chatting!",
  "history.reachedEnd": "You have reached the end of your chat history.",
  "history.loading": "Loading Chats...",
  "history.deletingChat": "Deleting chat...",
  "history.deleteSuccess": "Chat deleted successfully",
  "history.deleteFailed": "Failed to delete chat",
  "history.deletingAll": "Deleting all chats...",
  "history.deleteAllSuccess": "All chats deleted successfully",
  "history.deleteAllFailed": "Failed to delete all chats",
  "history.deleteConfirmTitle": "Are you absolutely sure?",
  "history.deleteConfirmDesc":
    "This action cannot be undone. This will permanently delete your chat and remove it from our servers.",
  "history.continue": "Continue",

  // User nav
  "user.guest": "Guest",
  "user.toggleDark": "Toggle dark mode",
  "user.toggleLight": "Toggle light mode",
  "user.signOut": "Sign out",
  "user.loginToAccount": "Login to your account",
  "user.loadingAuth": "Checking authentication status, please try again!",

  // Input
  "input.placeholder": "Send a message...",
  "input.searchModels": "Search models...",
  "input.waitForModel": "Please wait for the model to finish its response!",
  "input.uploadFailed": "Failed to upload file, please try again!",
  "input.pasteFailed": "Failed to upload pasted image(s)",

  // Visibility
  "visibility.private": "Private",
  "visibility.privateDesc": "Only you can access this chat",
  "visibility.public": "Public",
  "visibility.publicDesc": "Anyone with the link can access this chat",

  // Suggested actions
  "suggestions.0": "Analyze this product's keyword structure",
  "suggestions.1": "Optimize this Amazon bullet-point description",
  "suggestions.2": "Analyze competitor copy keyword coverage",
  "suggestions.3": "Check this listing copy for compliance risks",

  // Chat dialogs
  "chat.activateTitle": "Activate AI Gateway",
  "chat.activateDesc":
    "This application requires you to activate Vercel AI Gateway.",
  "chat.activateDescOwner":
    "This application requires the owner to activate Vercel AI Gateway.",
  "chat.activate": "Activate",
  "chat.cancel": "Cancel",
  "chat.errorDefault": "Oops, an error occurred!",

  // Auth
  "auth.signInTitle": "Sign In",
  "auth.signInDesc": "Use your email and password to sign in",
  "auth.signIn": "Sign in",
  "auth.noAccount": "Don't have an account? ",
  "auth.signUpLink": "Sign up",
  "auth.signUpFree": " for free.",
  "auth.signUpTitle": "Sign Up",
  "auth.signUpDesc": "Create an account with your email and password",
  "auth.signUp": "Sign Up",
  "auth.hasAccount": "Already have an account? ",
  "auth.signInLink": "Sign in",
  "auth.signInInstead": " instead.",
  "auth.email": "Email Address",
  "auth.password": "Password",
  "auth.confirmPassword": "Confirm Password",
  "auth.passwordRule": "Password must be at least 8 characters",
  "auth.confirmPasswordHint": "Re-enter your password to confirm",
  "auth.confirmPasswordRequired": "Please confirm your password",
  "auth.invalidCredentials": "Invalid credentials!",
  "auth.emailOrPasswordWrong": "Email or password is incorrect",
  "auth.fillEmailAndPassword": "Please enter your email and password",
  "auth.loginFailed": "Login failed. Please try again later.",
  "auth.validationFailed": "Failed validating your submission!",
  "auth.emailInvalid": "Please enter a valid email address",
  "auth.passwordTooShort": "Password must be at least 8 characters",
  "auth.passwordMismatch": "Passwords do not match",
  "auth.accountExists": "This email is already registered",
  "auth.createFailed": "Registration failed. Please try again later.",
  "auth.createSuccess": "Account created successfully!",
  "auth.registerSuccessLoginFailed": "Registration successful. Please sign in.",
  "auth.backToHome": "Back to Home",
  "auth.goToLogin": "Already have an account? Sign in",
  "auth.goToRegister": "Don't have an account? Sign up",
  "auth.showPassword": "Show password",
  "auth.hidePassword": "Hide password",

  // Language
  "lang.switch": "中文",
  "lang.label": "Language",

  // Errors (platform-level, shown in chat stream or toast)
  "errors.insufficientBalance":
    "Insufficient balance. Please top up and try again.",
  "errors.insufficientCredits":
    "Server Insufficient balance. Please top up and try again.",
  "errors.maxTokensTooHigh":
    "Output length is too high. Please reduce and try again.",
  "errors.modelUnavailable":
    "This model is temporarily unavailable. Please try again later or switch models.",
  "errors.rateLimited": "Too many requests. Please try again later.",
  "errors.invalidApiKey":
    "Platform API key misconfigured. Please contact admin.",
  "errors.invalidRequest": "Invalid request. Please try again.",
  "errors.upstreamTimeout": "The service timed out. Please try again later.",
  "errors.upstreamUnavailable":
    "The service is temporarily unavailable. Please try again later.",
  "errors.unsupportedModel":
    "This model is not supported. Please switch to another model.",
  "errors.internalError": "Internal server error. Please try again later.",
  "errors.unknownUpstream": "The request failed. Please try again later.",
  "errors.messageLimitExceeded":
    "You have reached your plan's message limit for this period. Upgrade or wait for renewal.",
  "errors.hourlyLimitExceeded":
    "You have reached your plan's hourly request limit. Please try again later.",
  "errors.inputTooLong":
    "This conversation is too long for your plan's input limit. Shorten the message or start a new chat.",
  "errors.loginRequired": "Please log in first to start chatting.",
  "errors.authChecking": "Verifying your account, please wait…",
  "errors.planExpired":
    "Your trial or plan has expired. Please purchase a plan to continue.",

  // Output reveal / Continue (local reveal; each click uses 1 message unit)
  "chat.continuationNotice":
    "This reply reached your plan's visible output limit. Click Continue to reveal more (uses 1 message from your allowance).",
  "chat.continuationContinue": "Continue",

  // Nav
  "nav.chat": "Chat",
  "nav.pricing": "Pricing",
  "nav.account": "Account",
  "nav.orders": "Orders",
  "nav.backToChat": "Back to Chat",

  // Plans
  "plan.trial": "Trial Day Pass",
  "plan.basic": "Basic",
  "plan.pro": "Pro",
  "plan.current": "Current plan",
  "plan.monthlyPrice": "¥{price}/mo",
  "plan.free.price": "Free",
  "plan.trial.price": "Free trial",
  "plan.models": "Available models",
  "plan.limits": "Usage limits",
  "plan.maxInput": "Max input: {limit}",
  "plan.maxOutput": "Max output: {limit}",
  "plan.maxInputChars": "Max input: {count} characters",
  "plan.maxOutputChars": "Max output: {count} characters",
  "plan.messageLimitDaily": "{count} msgs/day",
  "plan.messageLimitMonthly": "{count} msgs/mo",
  "plan.requestsPerHour": "{count} requests/hr",
  "plan.locked": "Upgrade",
  "plan.trialNote": "Free-model pool only",
  "plan.allModels": "All models",

  // Pricing page
  "pricing.title": "Choose your plan",
  "pricing.subtitle":
    "Start free, upgrade anytime for more models and higher limits.",
  "pricing.credit.title": "Credit",
  "pricing.credit.description":
    "Access all models, billed by actual usage with 1.3× platform markup",
  "pricing.credit.price": "¥500",
  "pricing.credit.priceSuffix": "/top-up",

  // Account page
  "account.bypassBadge": "Bypass Billing",
  "account.creditBalance": "Credit Balance",
  "account.title": "Account",
  "account.email": "Email",
  "account.currentPlan": "Current Plan",
  "account.balance": "Balance",
  "account.viewPricing": "View pricing plans",
  "account.upgrade": "Upgrade",
  "account.balanceUnit": "¥{amount}",
  "account.limits": "Usage Limits",
  "account.allowedModels": "Allowed Models",
  "account.recentUsage": "Recent Usage",
  "account.noUsage": "No usage records yet",
  "account.usageFree": "Free",
  "account.spendSummary": "Spending",
  "account.spendToday": "Today",
  "account.spendMonth": "This month",
  "account.expiry": "Expiry",
  "account.remaining": "Remaining Quota",
  "account.billing": "Billing",
  "account.renew": "Renew",
  "account.notAvailable": "Not available",
  "account.statusActive": "Active",
  "account.statusExpired": "Expired",

  // Pricing actions
  "pricing.currentBtn": "Current plan",
  "pricing.comingSoon": "Coming soon",
  "pricing.trialIncluded": "Included when you sign up",

  // Billing
  "billing.insufficientBalance":
    "Insufficient balance. Please top up and try again.",
  "billing.purchase": "Purchase",
  "billing.purchasing": "Redirecting to checkout…",
  "billing.successTitle": "Payment status",
  "billing.successNoSession": "Missing checkout session.",
  "billing.successLoadFailed":
    "Could not load order status. Check Orders in a moment.",
  "billing.successPaid": "Payment confirmed. Your plan is active.",
  "billing.successPending":
    "Processing your order. Your plan will activate once payment is confirmed.",
  "billing.successRefresh": "If this does not update, refresh or check Orders.",
  "billing.successState": "Order status",
  "billing.backToAccount": "Back to account",
  "billing.cancelTitle": "Checkout canceled",
  "billing.cancelDesc":
    "You were not charged. You can return to pricing anytime.",
  "billing.backToPricing": "Back to pricing",

  // Orders
  "orders.title": "Orders",
  "orders.subtitle": "Purchase history for your account.",
  "orders.empty": "No orders yet.",
  "orders.colPlan": "Plan",
  "orders.colStatus": "Status",
  "orders.colAmount": "Amount",
  "orders.colDate": "When",
  "orders.status.pending": "Pending",
  "orders.status.paid": "Paid",
  "orders.status.failed": "Failed",
  "orders.status.canceled": "Canceled",

  // Sidebar
  "sidebar.balance": "Balance: ¥{amount}",

  // Usage bar
  "usage.title": "Usage",
  "usage.remaining": "remaining",
  "usage.requestsLeft": "requests left",
  "usage.left": "left",

  // Misc
  "misc.loading": "Loading",
  "misc.submitForm": "Submit form",

  // Queue (Listing workflow)
  "queue.sidebar.entry": "Copy Queue",
  "queue.sidebar.section": "Listing 工作流",
  "queue.sidebar.newJob": "New job",
  "queue.title": "Queue",
  "queue.subtitle":
    "Listing operations workflow. Jobs flow through review checkpoints and run states.",
  "queue.backToQueue": "Back to queue",
  "queue.loginRequired": "Please sign in to use the queue.",
  "queue.empty.title": "No jobs yet",
  "queue.empty.description":
    "Jobs flow through review checkpoints, generation, and export. Start with a draft.",
  "queue.empty.action": "Create your first job",
  "queue.empty.filterTitle": "Nothing here",
  "queue.empty.filterDescription":
    "No jobs match this filter. Switch back to All to see everything.",
  "queue.draft.title": "New listing job",
  "queue.draft.subtitle":
    "Fill in product info and upload keywords. Save as a draft, then submit to the queue.",
  "queue.draft.jobTitle": "Job title",
  "queue.draft.jobTitlePlaceholder": "Optional — defaults from product info",
  "queue.draft.marketplace": "Marketplace",
  "queue.draft.outputLanguage": "Output language",
  "queue.draft.brandPlacement": "Display brand name",
  "queue.draft.brandPlacementNone": "Do not display",
  "queue.draft.brandPlacementStart": "At the beginning of the title",
  "queue.draft.brandPlacementEnd": "At the end of the title",
  "queue.draft.brandName": "Brand name",
  "queue.draft.brandNamePlaceholder": "Enter brand name",
  "queue.draft.titleLength": "Title length",
  "queue.draft.titleLengthHint":
    "Recommended Amazon title length is around 15 words.",
  "queue.draft.bulletLength": "Bullet length",
  "queue.draft.bulletLengthHint":
    "Recommended Amazon bullet length is around 20 words.",
  "queue.draft.bulletCount": "Bullet count",
  "queue.draft.bulletCountHint": "Number of bullets to generate.",
  "queue.draft.bulletsUnit": "bullets",
  "queue.draft.wordsUnit": "words",
  "queue.draft.competitorRefs": "Competitor Reference",
  "queue.draft.competitorRefsOptional": "Optional",
  "queue.draft.competitorRefsHint":
    "Optional. Add competitor listings or ASINs for keyword planning and style reference.",
  "queue.draft.competitorRefsEmpty": "No competitor references yet. Add one below.",
  "queue.draft.competitorLabel": "Competitor",
  "queue.draft.competitorTitle": "Competitor title",
  "queue.draft.competitorContent": "Competitor copy",
  "queue.draft.addCompetitor": "Add competitor",
  "queue.draft.removeCompetitor": "Remove competitor",
  "queue.draft.tooManyCompetitors": "Maximum 10 competitors",
  "queue.draft.create": "Save draft",
  "queue.draft.createFailed": "Could not create job",
  "queue.draft.dbNotReady":
    "Database not ready. Run in terminal: pnpm prisma migrate deploy",
  "queue.draft.internalError": "Server error. Please try again later.",
  "queue.draft.titleRequired": "Job title is required",
  "queue.draft.productInfoTooLong": "Product info is too long",
  "queue.draft.keywordsTooLong": "Keywords payload is too long",
  "queue.draft.productInfo": "Product info",
  "queue.draft.keywords": "Keywords",
  "queue.draft.keywordsUploadHint":
    "Drag a keyword CSV or Excel file here, or click to choose",
  "queue.draft.useExample": "Use example",
  "queue.draft.validationProduct": "Product info is required",
  "queue.draft.validationKeywords": "Add at least one keyword",
  "queue.draft.keywordsOptional": "Upload keyword file (optional)",
  "queue.draft.keywordsOptionalHint":
    "Optional — AI will use the file as buyer-language reference, not a literal word list.",

  // AI Guidance / Constraints form
  "queue.constraints.title": "AI Guidance",
  "queue.constraints.subtitle":
    "Hard constraints for must-include, title-required, and forbidden terms.",
  "queue.constraints.mustInclude": "Must Include",
  "queue.constraints.mustIncludePlaceholder": "Press Enter or comma to add",
  "queue.constraints.mustIncludeHint":
    "Hard constraint — each term must appear in the listing.",
  "queue.constraints.titleRequired": "Title Required",
  "queue.constraints.titleRequiredPlaceholder": "Terms that must appear in the title",
  "queue.constraints.titleRequiredHint":
    "Hard constraint — each term must appear in the title.",
  "queue.constraints.forbidden": "Must Not Include",
  "queue.constraints.forbiddenPlaceholder": "e.g. brand names, trademarks",
  "queue.constraints.forbiddenHint":
    "Hard constraint — these terms must not appear anywhere.",
  "queue.constraints.tagAdd": "Add",
  "queue.constraints.tagRemove": "Remove",

  // Job states (collapsed display labels)
  "queue.state.draft": "Draft",
  "queue.state.generating": "Generating",
  "queue.state.content_review": "Content Review",
  "queue.state.completed": "Completed",

  // Queue filter chips
  "queue.filter.all": "All",

  // Job state panel
  "queue.state.current": "Current state",
  "queue.state.terminal": "Terminal — no further actions.",

  // Transition button labels (user-facing)
  "queue.action.submit": "Generate listing",
  "queue.action.qa_pass": "Approve",
  "queue.action.qa_fail": "Regenerate",
  "queue.action.export": "Export",
  "queue.action.cancel": "Cancel and return to draft",

  "queue.generationOptions.title": "Listing Generation Options",
  "queue.generationOptions.hint": "Choose what to generate. Select at least one option.",
  "queue.generationOptions.listing": "Listing Content",
  "queue.generationOptions.searchTerms": "Search Terms",

  // Optimization summary card
  "queue.summary.title": "AI Optimization Summary",
  "queue.summary.optimizationApplied": "Optimization Applied",
  "queue.summary.opt.semanticUnderstanding": "Semantic understanding",
  "queue.summary.opt.discoverability": "Discoverability optimization",
  "queue.summary.opt.naturalLanguage": "Natural language phrasing",
  "queue.summary.opt.antiStuffing": "Anti keyword stuffing",
  "queue.summary.opt.amazonStyle": "Amazon style formatting",
  "queue.common.actions": "Actions",
  "queue.draft.hint":
    "Drafts stay editable until you submit them to the queue from the job detail page.",
  "queue.job.untitled": "Untitled job",
  "queue.job.rename": "Rename",
  "queue.job.delete": "Delete",
  "queue.job.deleteTitle": "Delete job?",
  "queue.job.deleteDescription": "This action cannot be undone.",
  "queue.job.deleteConfirm": "Delete this job? This cannot be undone.",
  "queue.job.renameFailed": "Rename failed",
  "queue.job.deleteFailed": "Delete failed",
  "queue.batch.clearSelection": "Clear selection",
  "queue.batch.selectedCount": "{count} selected",
  "queue.batch.deleteTitle": "Delete {count} jobs?",
  "queue.batch.deleteButton": "Delete ({count})",
  "queue.batch.deletePartialFailed": "Some jobs could not be deleted",

  "queue.job.listingTitleLabel": "Title ({language})",
  "queue.job.listingBulletsLabel": "Bullets ({language})",
  "queue.job.titleZhLabel": "Title (Chinese)",
  "queue.job.bulletsZhLabel": "Bullets (Chinese)",
  "queue.job.missingChineseHint":
    "No Chinese reference found. Regenerate and verify the model outputs titleZh / bulletsZh in JSON.",
  "queue.job.copy": "Copy",
  "queue.job.copySuccess": "Copied to clipboard",
  "queue.job.copyEmpty": "Nothing to copy",

  "queue.job.searchTerms.title": "Search Terms",
  "queue.job.searchTerms.generatedAt": "Generated {time}",
  "queue.job.searchTerms.finalTerms": "Final Search Terms",
  "queue.job.searchTerms.bytesUsed": "Bytes Used",
  "queue.job.searchTerms.includedKeywords": "Included Keywords",
  "queue.job.searchTerms.detectedBrands": "Detected Brands ({count})",
  "queue.job.searchTerms.detectedIpTerms": "Detected IP Terms ({count})",
  "queue.job.searchTerms.noneDetected": "None detected.",
  "queue.job.searchTerms.warnings": "Warnings",

  "queue.language.en": "English",
  "queue.language.zh": "Chinese",
  "queue.language.de": "German",
  "queue.language.fr": "French",
  "queue.language.es": "Spanish",
  "queue.language.it": "Italian",
  "queue.language.ja": "Japanese",
  "queue.language.ar": "Arabic",
  "queue.language.nl": "Dutch",
  "queue.language.sv": "Swedish",
  "queue.language.pl": "Polish",
  "queue.language.pt": "Portuguese",
  "queue.language.tr": "Turkish",

  "queue.marketplace.US": "United States (US)",
  "queue.marketplace.UK": "United Kingdom (UK)",
  "queue.marketplace.CA": "Canada (CA)",
  "queue.marketplace.DE": "Germany (DE)",
  "queue.marketplace.FR": "France (FR)",
  "queue.marketplace.ES": "Spain (ES)",
  "queue.marketplace.IT": "Italy (IT)",
  "queue.marketplace.NL": "Netherlands (NL)",
  "queue.marketplace.SE": "Sweden (SE)",
  "queue.marketplace.PL": "Poland (PL)",
  "queue.marketplace.JP": "Japan (JP)",
  "queue.marketplace.SG": "Singapore (SG)",
  "queue.marketplace.AU": "Australia (AU)",
  "queue.marketplace.AE": "United Arab Emirates (AE)",
  "queue.marketplace.SA": "Saudi Arabia (SA)",
  "queue.marketplace.MX": "Mexico (MX)",
  "queue.marketplace.BR": "Brazil (BR)",
  "queue.marketplace.TR": "Turkey (TR)",

  // Competitor by ASIN (listing queue)
  "queue.draft.addCompetitorByAsin": "Add competitor by ASIN",
  "queue.draft.addCompetitorByAsinHint":
    "Enter a competitor ASIN. Reuses product library data when available, otherwise fetches and saves it automatically.",
  "queue.draft.asinPlaceholder": "e.g. B073JYC4XM",
  "queue.draft.asinRequired": "Please enter an ASIN",
  "queue.draft.asinFetchAndAdd": "Fetch and add",
  "queue.draft.asinResolving": "Fetching…",
  "queue.draft.asinResolveFailed": "Failed to fetch competitor data",
  "queue.draft.asinResolvedFromDb": "Competitor added from product library",
  "queue.draft.asinResolvedFromApi": "Competitor fetched and added",

  // Products (ASIN product library)
  "products.sidebar.entry": "Product Library",
  "products.title": "Product Library",
  "products.subtitle":
    "Look up Amazon product data by ASIN and marketplace, and save it for reuse.",
  "products.loginRequired": "Please sign in to use the product library.",
  "products.asinLabel": "ASIN",
  "products.asinPlaceholder": "e.g. B073JYC4XM",
  "products.domainLabel": "Amazon marketplace",
  "products.lookup": "Look up",
  "products.looking": "Looking up…",
  "products.save": "Save to library",
  "products.saving": "Saving…",
  "products.updateInDb": "Update saved record",
  "products.alreadySaved": "This product is already saved",
  "products.saveSuccess": "Saved to product library",
  "products.viewOnAmazon": "View on Amazon",
  "products.brand": "Brand",
  "products.price": "Price",
  "products.rating": "Rating",
  "products.savedTitle": "Saved products",
  "products.savedEmpty": "No saved products yet.",
  "products.delete": "Delete",
  "products.deleteSuccess": "Deleted",
  "products.errors.asinRequired": "Please enter an ASIN",
  "products.errors.lookupFailed": "Lookup failed, please try again",
  "products.errors.saveFailed": "Save failed, please try again",
  "products.errors.deleteFailed": "Delete failed, please try again",

  // Image plans
  "imagePlans.sidebar.entry": "Image Plans",
  "imagePlans.title": "Image Plans",
  "imagePlans.subtitle":
    "Upload competitor reference images to generate a Listing image requirements plan.",
  "imagePlans.loginRequired": "Please sign in to use image plans.",
  "imagePlans.new": "New image plan",
  "imagePlans.newSubtitle":
    "Reference images are required; provide notes or link a Listing source.",
  "imagePlans.backToList": "Back to list",
  "imagePlans.empty.title": "No image plan jobs yet",
  "imagePlans.empty.description":
    "Upload competitor references to generate Hero, Feature, Lifestyle, and Comparison briefs.",
  "imagePlans.table.title": "Title",
  "imagePlans.table.state": "State",
  "imagePlans.table.images": "Images",
  "imagePlans.table.updated": "Updated",
  "imagePlans.state.draft": "Draft",
  "imagePlans.state.generating": "Generating",
  "imagePlans.state.completed": "Completed",
  "imagePlans.state.failed": "Failed",
  "imagePlans.form.title": "Job title",
  "imagePlans.form.titlePlaceholder": "Optional — defaults to first line of notes",
  "imagePlans.form.referenceImages": "Reference images",
  "imagePlans.form.notes": "Notes",
  "imagePlans.form.notesPlaceholder": "Selling points, materials, use cases, etc.",
  "imagePlans.form.imageCount": "Total images (incl. hero)",
  "imagePlans.form.imageCountHint":
    "4–9 images including 1 hero; secondary split follows Amazon conventions.",
  "imagePlans.form.listingSource": "Linked Listing copy (optional)",
  "imagePlans.upload.add": "Add images",
  "imagePlans.upload.uploading": "Uploading…",
  "imagePlans.upload.hint": "JPEG/PNG up to 5MB each; 3–10 images recommended.",
  "imagePlans.upload.maxReached": "Reference image limit reached",
  "imagePlans.upload.failed": "Image upload failed",
  "imagePlans.listingSource.placeholder": "Select a Listing job",
  "imagePlans.listingSource.none": "None",
  "imagePlans.listingSource.empty": "No Listing jobs with generated copy yet",
  "imagePlans.generate.submit": "Generate image plan",
  "imagePlans.generate.retry": "Regenerate",
  "imagePlans.generate.running": "Generating…",
  "imagePlans.generate.failed": "Generation failed",
  "imagePlans.create.failed": "Failed to create job",
  "imagePlans.validation.contextRequired":
    "Provide notes or select a linked Listing source",
  "imagePlans.delete": "Delete",
  "imagePlans.delete.failed": "Delete failed",
  "imagePlans.detail.imageCount": "Total images: {count} (incl. hero)",
  "imagePlans.detail.linkedListing": "Linked Listing:",
  "imagePlans.detail.referenceImages": "Reference images",
  "imagePlans.detail.result": "Listing image plan",
  "imagePlans.result.hero": "Hero image",
  "imagePlans.result.features": "Feature images",
  "imagePlans.result.lifestyles": "Lifestyle images",
  "imagePlans.result.comparisons": "Comparison images",
  "imagePlans.result.feature": "Feature",
  "imagePlans.result.goal": "Goal",
  "imagePlans.result.coreSellingPoint": "Core selling point",
  "imagePlans.result.sellingPoint": "Selling point",
  "imagePlans.result.copySuggestion": "Copy suggestion",
  "imagePlans.result.referenceImages": "Reference images",
  "imagePlans.result.referenceImagesMissing": "No matching reference images",
  "imagePlans.result.scene": "Scene",
  "imagePlans.result.targetUser": "Target user",
  "imagePlans.result.comparisonContent": "Comparison content",
  "imagePlans.result.comparisonFocus": "Comparison focus",
};
