const PropertyController = require("../Controllers/allPropertiesController");
// const getSaleProperties = require("../Controllers/salePropertiesController");
// const RentProperties = require("../Controllers/rentPropertiesController");
// const getSingleProperty = require("../Controllers/GetSingleProperty");
const ParseXml = require("../Controllers/XmlParser");
const AllFilter = require("../Controllers/UniversalFilter");
const ListProperty = require("../Controllers/PropertyListing");
// const OffPlanProperties = require("../Controllers/OffplanPropertyController");
const NewOffPlanProperties = require("../Controllers/NewOffplanController");
const ReferProperties = require("../Controllers/ReferPropertyController");
const ContactUs = require("../Controllers/Contact");
const Blogs = require("../Controllers/BlogController");
const News = require("../Controllers/NewsController");
const CommunityGuides = require("../Controllers/CommunityGuideController");
const Podcast = require("../Controllers/PodcastController");
const HeroController = require("../Controllers/HeroContentController");
const LeaderboardController = require("../Controllers/LeaderboardController");
const middleWare = require("../Middlewares/VerifyLoginReferralToken");
const { formLimit, authLimit } = require("../Middlewares/RateLimit");
const propertyListForm = require("../Controllers/PropertyListForm");
const propertyValuation = require("../Controllers/PropertyValuation");
const offPlanListingForm = require("../Controllers/OffPlanController");
const RentalYieldMortgageApproval = require("../Controllers/RentalYieldMortgageApproval");
const MortgageApproval = require("../Controllers/MortgageApproval");
const MortgageQuote = require("../Controllers/GetMorgageQuote");
const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const GetLocationRedin = require("../Controllers/GetLocationRedin");
const DashboardLoginAuthController = require("../Controllers/DashboardLoginAuthController");
const AdminAuthMiddleware = require("../Middlewares/Auth");
const LandingPageController = require("../Controllers/LandingPageController");
// Import Agent Controller
const AgentController = require("../Controllers/AgentController");
const CategoryController = require("../Controllers/CategoryController");
// testing Routes
const testController2 = require("../Controllers/testController2");
const testController = require("../Controllers/testController");
const footerSubscribeEmail = require("../Controllers/FooterSubscribe");
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const axios = require("axios");
const offPlanDownloadController = require("../Controllers/OffplanDownloadController");
const OffplanPixxiController = require("../Controllers/OFFPLAN_PIXXI/offPlanPIXXIController");

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const mainStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, "../uploads");
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, unique + "-" + file.originalname);
  },
});

// Agent storage - separate directory for agent images
const agentStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "agent-images",
    allowed_formats: ["jpg", "jpeg", "png", "gif", "webp"],
    transformation: [
      { width: 800, height: 800, crop: "limit" }, 
      { quality: "auto" },
    ],
    public_id: (req, file) => {
      const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
      return `agent-${unique}`;
    },
  },
});

// File filter - only allow images
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("Only image files are allowed!"), false);
  }
};

// Agent-specific upload middleware
const agentUpload = multer({
  storage: agentStorage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

// General upload middleware (for blogs, news, hero content, etc.)
const upload = multer({
  storage: mainStorage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 2MB limit
});

// New Routes For Hero Controller
const heroUpload = HeroController.upload.fields([
  { name: "image", maxCount: 1 },
  { name: "video", maxCount: 1 },
]);

router.get("/get-hero", HeroController.getHero);
router.post(
  "/hero/upload",
  AdminAuthMiddleware,
  heroUpload,
  HeroController.uploadHero,
);
router.put(
  "/hero/update",
  AdminAuthMiddleware,
  heroUpload,
  HeroController.updateHero,
);
router.delete(
  "/hero/image",
  AdminAuthMiddleware,
  HeroController.deleteHeroImage,
);
router.delete(
  "/hero/video",
  AdminAuthMiddleware,
  HeroController.deleteHeroVideo,
);

// Hero Content
// router.get("/get-hero", HeroController.getHero);
// router.post(
//   "/add-replace",
//   HeroController.upload.single("media"),
//   HeroController.addOrReplaceHero,
// );
// router.put(
//   "/update",
//   HeroController.upload.single("media"),
//   HeroController.updateHero,
// );

// S3 Image Proxy — fetches S3 images server-side to avoid browser CORS issues
router.get("/image-proxy", async (req, res) => {
  const { key } = req.query;
  if (!key) return res.status(400).send("Missing key");
  const s3Url = `https://arabianestatesproperties.s3.us-east-1.amazonaws.com/${key}`;
  try {
    const response = await axios.get(s3Url, { responseType: "arraybuffer" });
    const contentType = response.headers["content-type"] || "image/jpeg";
    res.set("Content-Type", contentType);
    res.set("Cache-Control", "public, max-age=86400");
    res.send(response.data);
  } catch (err) {
    console.error("image-proxy error:", err.message);
    res.status(502).send("Failed to fetch image");
  }
});

// Contact us
router.post("/Contact", formLimit, ContactUs.createContact);
router.get("/GetContact", AdminAuthMiddleware, ContactUs.getContacts);
router.delete("/DeleteContact", AdminAuthMiddleware, ContactUs.deleteContact);

// Properties Api's
// router.get("/all-properties", PropertyController.getAllProperties);
// router.get("/sale-properties", getSaleProperties);
// router.get("/rent-properties", RentProperties.getRentProperties);

// Offplan Property Api's
// router.get("/offplan-property", OffPlanProperties.GetOffPlanProperties);
router.get("/single-property", PropertyController);

// New API for offplan properties
router.get(
  "/save-offplan-property",
  NewOffPlanProperties.fetchAndSaveProperties,
);
router.get(
  "/get-offplan-property",
  NewOffPlanProperties.getNewOffPlanProperties,
);
router.get(
  "/get-offplan-single-property",
  NewOffPlanProperties.getSIngleOffplanProperty,
);
router.get(
  "/offplanfilterbydeveloper",
  NewOffPlanProperties.FilterDeveloperOffplanProperty,
);
router.get(
  "/filterByHandoverQuarter",
  NewOffPlanProperties.filterByHandoverQuarter,
);

router.get("/offplanminprice", NewOffPlanProperties.filterByMinPrice);
router.get("/offplanmaxprice", NewOffPlanProperties.filterByMaxPrice);
router.get("/OffPlanLocation", NewOffPlanProperties.OffSearchProperty);
router.get(
  "/OffPlanLocationSuggestion",
  NewOffPlanProperties.getOffPlanAddressSuggestions,
);
router.get(
  "/OffPlanDeveloperSuggestion",
  NewOffPlanProperties.getOffPlanDeveloperSuggestions,
);
router.get(
  "/fetchSimilarNewOffPlan",
  NewOffPlanProperties.offPlanFilterByCommunity,
);

router.get(
  "/universalFilterNewOffPlan",
  NewOffPlanProperties.filterOffPlanProperties,
);

// toggle Status of the newOffplan Properties
router.put(
  "/update-status-offplan-properties/:id",
  AdminAuthMiddleware,
  NewOffPlanProperties.StatusUpdateOffPlanProperties,
);
// Dashboard Filter
router.get(
  "/filter-offplan-properties",
  AdminAuthMiddleware,
  NewOffPlanProperties.filterDashboardProperties,
);

// Refer Property Api's
router.post(
  "/ReferProperty",
  formLimit,
  require("../Middlewares/ReferralSpamGuard"),
  ReferProperties.ReferProperty,
);
router.get("/AllReferelProperties", ReferProperties.GetAllReferal);
router.get("/Track-Refer-Lead", ReferProperties.trackQUery);
router.put("/Update-Refer-Lead", ReferProperties.updateQueryProgress);
router.get("/Delete-Refer-Lead", ReferProperties.deleteQuery);
router.post("/refer-track-logout", ReferProperties.Referrerlogout);
router.post("/refer-password-reset", authLimit, ReferProperties.ReferTrackResetPassword);

// Blogs Api's
router.get("/GetBlogs", Blogs.GetAllBlogs);
router.get("/SingleBlog", Blogs.getSingleBlog);
router.get("/SingleBlogBySlug", Blogs.getBlogBySlug);
router.get("/DeleteBlog", AdminAuthMiddleware, Blogs.deleteBlog);
router.get("/GetBlogByTag", Blogs.getBlogsByTags);
router.post("/Addblog", AdminAuthMiddleware, Blogs.upload, Blogs.createBlog);
router.put(
  "/UpdateBlog/:id",
  AdminAuthMiddleware,
  Blogs.upload,
  Blogs.updateBlog,
);
router.get("/getBlogByAgent", Blogs.getBlogsByAgent);

// Category Routes
router.post(
  "/create-category",
  AdminAuthMiddleware,
  CategoryController.createCategory,
);
router.get("/get-category", CategoryController.getCategories);
router.put(
  "/update-category",
  AdminAuthMiddleware,
  CategoryController.updateCategory,
);
router.delete(
  "/delete-category",
  AdminAuthMiddleware,
  CategoryController.deleteCategory,
);

// News Routes/
router.get("/GetNews", News.GetAllNews);
router.get("/SingleNews", News.getSingleNews);
router.get("/SingleNewsBySlug", News.getNewsBySlug);
router.get("/DeleteNews", AdminAuthMiddleware, News.deleteNews);
router.get("/GetNewsByTag", News.getNewsByTags);
router.post("/AddNews", AdminAuthMiddleware, News.upload, News.createNews);
router.put("/UpdateNews", AdminAuthMiddleware, News.upload, News.updateNews);

// Community Guideline
router.get("/GetCommunityGuides", CommunityGuides.getAllCommunityGuides);
router.get("/SingleCommunityGuide", CommunityGuides.getSingleCommunityGuide);
router.get(
  "/DeleteCommunityGuide",
  AdminAuthMiddleware,
  CommunityGuides.deleteCommunityGuide,
);
router.post(
  "/AddCommunityGuide",
  AdminAuthMiddleware,
  CommunityGuides.uploadMultiple,
  CommunityGuides.createCommunityGuide,
);
router.post(
  "/UpdateCommunityGuide",
  AdminAuthMiddleware,
  CommunityGuides.uploadMultiple,
  CommunityGuides.updateCommunityGuide,
);

router.post("/off-plan-form", formLimit, offPlanListingForm.createOffPlanContact);
router.get(
  "/off-plan-contacts",
  AdminAuthMiddleware,
  offPlanListingForm.getOffPlanContacts,
);
router.delete(
  "/off-plan-contacts-delete/:id",
  AdminAuthMiddleware,
  offPlanListingForm.deleteOffPlanContact,
);

// OffPlan PIXXI Projects
router.post("/pixxi/fetch", OffplanPixxiController.syncWellingtonPIXXIProjects);
router.get(
  "/offplan/projects/properties",
  OffplanPixxiController.getOffplanPIXXIProperties,
);
router.get(
  "/offplan/projects/slug/:slug",
  OffplanPixxiController.getOffplanPIXXIPropertyBySlug,
);
router.get(
  "/offplan/projects/similar/:slug",
  OffplanPixxiController.getSimilarOffplanPIXXIProperties,
);
router.get(
  "/offplan/projects/location-suggestions",
  OffplanPixxiController.getOffplanPIXXILocationSuggestions,
);
router.get(
  "/offplan/projects/developer-suggestions",
  OffplanPixxiController.getOffplanPIXXIDeveloperSuggestions,
);
router.get(
  "/offplan/projects/developers",
  OffplanPixxiController.getAllOffplanPIXXIDevelopers,
);
// router.post("/offplan/projects/backfill-slugs", OffplanPixxiController.backfillOffplanPIXXISlugs)

router.post(
  "/CreatePodcast",
  AdminAuthMiddleware,
  Podcast.upload,
  Podcast.createPodcast,
);
router.get("/AllPodcasts", Podcast.getAllPodcasts);
router.get("/SinglePodcast", Podcast.getPodcastById);
router.get("/SinglePodcastBySlug", Podcast.getPodcastBySlug);
router.get("/PodcastByTag", Podcast.getPodcastsByTags);
router.post(
  "/UpdatePodcast",
  AdminAuthMiddleware,
  Podcast.upload,
  Podcast.updatePodcast,
);
router.get("/DeletePodcast", AdminAuthMiddleware, Podcast.deletePodcast);

// router.get("/SinglePodcast", Podcast.getSinglePodcast);

// Universal filter for All property pages section
// router.get("/Universal-filter", AllFilter.enhancedSpecializedFilter);
// New universal filter

router.get("/Universal-filter", AllFilter.UniversalSpecializedFilter);

router.get("/Sort-Properties", AllFilter.SortProperties);
// router.get("/Location-filter-property", AllFilter.filterByLocation);
// router.get("/Similar-property", AllFilter.filterByCommunity);
router.get("/Similar-property", AllFilter.NewfilterByCommunity);
router.get("/Property-location-suggestions", AllFilter.getAddressSuggestions);

// AGENT API ENDPOINTS
router.post(
  "/register-agents",
  AdminAuthMiddleware,
  agentUpload.single("imageUrl"),
  AgentController.createAgent,
);
// Your route is already correct!
router.post(
  "/update-agent",
  AdminAuthMiddleware,
  agentUpload.single("image"),
  AgentController.updateAgent,
);

// Get all agents (with pagination, sorting, etc.)
router.get("/Allagents", AgentController.getAgents);
// router.get("/AllLeaderboardAgents", AgentController.getAgentsForLeaderboard);
// router.get("/SequenceAgent", AgentController.getAgentsBySequence);

router.get("/Agent", AgentController.getAgentById);
router.get("/AgentByEmail", AgentController.getAgentByEmail);
router.get("/delete-agent", AdminAuthMiddleware, AgentController.deleteAgent);
router.get("/getAgentLanguages", AgentController.getAgentLanguages);
// router.post("/backfill-agent-images", AgentController.backfillAgentCompressImages)

// Leaderboard Routes
router.get(
  "/GetAgentDeals",
  LeaderboardController.syncAgentDealsFromSalesforce,
);
router.get(
  "/GetAgentCommissions",
  LeaderboardController.syncAgentCommissionsFromSalesforce,
);
router.get(
  "/GetAgentViewings",
  LeaderboardController.syncAgentViewingsFromSalesforce,
);
router.get(
  "/UpdateMonthlyProperty",
  LeaderboardController.updateMonthlyPropertiesForAllAgents,
);
router.post("/SaleforceAuthToken", LeaderboardController.getSalesforceToken);
router.get("/getLeaderboardAgents", LeaderboardController.getLeaderboardAgents);

// Manual Testing
router.post(
  "/ManualSaleforceAuthToken",
  LeaderboardController.GetSalesForceToken,
);

// Category Routes

// Adeel EndPionts
router.post("/track-referrer", authLimit, ReferProperties.trackRefer);

router.get(
  "/verify-referral-token",
  middleWare,
  ReferProperties.verifyReferrerToken,
);

router.post("/propertyValuation", formLimit, propertyValuation.createPropertyValuation);
router.get(
  "/get-property-valuations",
  AdminAuthMiddleware,
  propertyValuation.getPropertyValuations,
);
router.delete(
  "/delete-property-valuation/:id",
  AdminAuthMiddleware,
  propertyValuation.deletePropertyValuation,
);

router.post("/list-property-form", formLimit, propertyListForm.createPropertyListForm);
router.get(
  "/get-list-property-forms",
  AdminAuthMiddleware,
  propertyListForm.getPropertyListsForm,
);
router.delete(
  "/delete-list-property-form/:id",
  AdminAuthMiddleware,
  propertyListForm.deletePropertyListForm,
);

// router.post("/agent-update/:trackingCode", ReferProperties.agentUpdate)

router.put(
  "/update-community-guide-status/:id",
  AdminAuthMiddleware,
  CommunityGuides.updateCommunityStatus,
);
router.get("/get-community-guides", CommunityGuides.getAllCommunityGuideInfo);

router.get("/redin/location", GetLocationRedin.getLocationFromRedin);
router.get(
  "/extract-location-redin",
  GetLocationRedin.extractLocationFromRedin,
);
router.get("/check-properties-with-redin", GetLocationRedin.updatePropertyData);
router.get(
  "/get-all-extracted-location",
  GetLocationRedin.getAllRedinLocationFromDatabase,
);

router.post("/mortgage-quote", formLimit, MortgageQuote.createMortgageQuote);
router.get(
  "/get-all-mortgage-quote",
  AdminAuthMiddleware,
  MortgageQuote.getMortgageQuotes,
);
router.delete(
  "/delete-mortgage-quote/:id",
  AdminAuthMiddleware,
  MortgageQuote.deleteMortgageQuote,
);

router.post("/mortgage-approval", formLimit, MortgageApproval.createMortgageApproval);
router.get(
  "/get-all-mortgage-approvals",
  AdminAuthMiddleware,
  MortgageApproval.getMortgageApprovals,
);
router.delete(
  "/delete-mortgage-approval/:id",
  AdminAuthMiddleware,
  MortgageApproval.deleteMortgageApproval,
);

router.post(
  "/rental-yield-mortgage-approval",
  formLimit,
  RentalYieldMortgageApproval.createRentalYieldApproval,
);
router.get(
  "/get-all-rental-yield-approvals",
  AdminAuthMiddleware,
  RentalYieldMortgageApproval.getRentalYieldApprovals,
);
router.delete(
  "/delete-rental-yeild-approval/:id",
  AdminAuthMiddleware,
  RentalYieldMortgageApproval.deleteRentalYieldApproval,
);

router.get("/landing-page-content", LandingPageController.getLandingPage);
router.get(
  "/landing-page-content/admin",
  AdminAuthMiddleware,
  LandingPageController.getAdminLandingPage,
);
router.post(
  "/reserve-lead",
  formLimit,
  require("../Controllers/ReserveLeadController").registerLead,
);
router.put(
  "/landing-page-content",
  AdminAuthMiddleware,
  LandingPageController.updateLandingPage,
);

router.post("/auth/login", authLimit, DashboardLoginAuthController.login);
router.get("/auth/refresh-token", DashboardLoginAuthController.refreshToken);
router.get(
  "/auth/verify",
  AdminAuthMiddleware,
  DashboardLoginAuthController.verifyToken,
);
router.post("/auth/logout", DashboardLoginAuthController.logout);

// test Routes
router.get("/get-all-redin-data", GetLocationRedin.getAllRedinData);
// router.get("/test-route-for-redin-data", GetLocationRedin.MatchgeoPiontNew);

// Route for testing Coordinates
router.get("/get-coordinates", testController2.getPropertiesWithCoordinates);
router.get("/test-controller-geo-pionts", testController.MatchgeoPiont);

// Send Email from Footer
router.post("/subscribe", formLimit, footerSubscribeEmail.subscribeEmail);
router.post("/magazine/contact", formLimit, footerSubscribeEmail.contactMagazine);

// Download Brochure & FloorPlan
router.post(
  "/download-request",
  formLimit,
  offPlanDownloadController.createOffplanDownload,
);
router.get(
  "/get-offplan-downloads",
  AdminAuthMiddleware,
  offPlanDownloadController.getOffplanDownloads,
);
router.delete(
  "/delete-offplan-download",
  AdminAuthMiddleware,
  offPlanDownloadController.deleteOffplanDownload,
);

// ========== OPTIMIZED GEO POINT MATCHING ROUTES ==========
// Option 1: Optimized non-blocking (still waits for completion but doesn't freeze server)
// router.get("/match-geo-point-optimized", testController2.MatchGeoPointOptimized)

// Option 2: Background processing (returns immediately, check status endpoint)
// router.get("/match-geo-point-background", testController2.MatchGeoPointBackground)
// router.get("/match-geo-point-status", testController2.GetBackgroundJobStatus)

// Leaderboard Agent
// Search agents by name or email
// router.get(
//   "/agents/search",
//   AgentController.searchAgents
// );c

// Get top performing agents
// router.get(
//   "/agents/top",
//   AgentController.getTopAgents
// );

// Get agent statistics
// router.get(
//   "/agents/statistics",
//   AgentController.getAgentStatistics
// );

// Get specific agent details (by agentId or email)
// router.get(
//   "/agents/:identifier",
//   AgentController.getAgentDetails
// );

// Get an agent's properties (with filters)
// router.get(
//   "/agents/:identifier/properties",
//   AgentController.getAgentProperties
// );

// Update agent (with optional new image)
// router.put(
//   "/agents/:identifier",
//   upload.single("image"),
//   AgentController.updateAgent
// );

// Deactivate (or delete) an agent
// router.delete(
//   "/agents/:identifier",
//   AgentController.deactivateAgent
// );

// GET /api/agents - Get all agents with pagination and sorting
// Query params: page, limit, sortBy, sortOrder
// Example: /api/agents?page=1&limit=20&sortBy=totalProperties&sortOrder=desc
// router.get("/agents", AgentController.getAllAgents);

// GET /api/agents/search - Search agents by name or email
// Query params: query, page, limit
// Example: /api/agents/search?query=john&page=1&limit=10
// router.get("/agents/search", AgentController.searchAgents);

// GET /api/agents/top - Get top performing agents
// Query params: limit, type (total/sale/rent/offplan)
// Example: /api/agents/top?limit=10&type=sale
// router.get("/agents/top", AgentController.getTopAgents);

// GET /api/agents/statistics - Get agent statistics and analytics
// router.get("/agents/statistics", AgentController.getAgentStatistics);

// GET /api/agents/:identifier - Get specific agent details (by ID or email)
// Example: /api/agents/samantha@arabianestates.ae or /api/agents/507f1f77bcf86cd799439011
// router.get("/agents/:identifier", AgentController.getAgentDetails);

// GET /api/agents/:identifier/properties - Get agent's properties with filters
// Query params: listingType, status, minPrice, maxPrice, bedrooms, propertyType, page, limit
// Example: /api/agents/samantha@arabianestates.ae/properties?listingType=Sale&bedrooms=3&page=1&limit=10
// router.get("/agents/:identifier/properties", AgentController.getAgentProperties);

// PUT /api/agents/:identifier - Update agent information
// Body: { firstName, lastName, phone, mobilePhone }
// router.put("/agents/:identifier", AgentController.updateAgent);

// DELETE /api/agents/:identifier - Deactivate agent (soft delete)
// router.delete("/agents/:identifier", AgentController.deactivateAgent);

// ================================
// AGENT UTILITY ENDPOINTS (Optional - for admin use)
// ================================

// You can also add these utility endpoints if you want admin functionality
// Uncomment and add AgentService import at the top if needed

/*
const AgentService = require("../Services/agentService");

// GET /api/agents/admin/cleanup - Clean up orphaned properties
router.get("/agents/admin/cleanup", async (req, res) => {
  try {
    const result = await AgentService.cleanupOrphanedProperties();
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/agents/admin/sync - Synchronize agent counts
router.get("/agents/admin/sync", async (req, res) => {
  try {
    const result = await AgentService.synchronizeAgentCounts();
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/agents/admin/duplicates - Find duplicate agents
router.get("/agents/admin/duplicates", async (req, res) => {
  try {
    const result = await AgentService.findDuplicateAgents();
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/agents/admin/validate - Validate data integrity
router.get("/agents/admin/validate", async (req, res) => {
  try {
    const result = await AgentService.validateDataIntegrity();
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/agents/admin/performance - Generate performance report
router.get("/agents/admin/performance", async (req, res) => {
  try {
    const { timeframe = 'month' } = req.query;
    const result = await AgentService.generatePerformanceReport(timeframe);
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
*/

// Hero Section filter
// router.get("/All-Hero-filters", AllFilter.specializedFilter);

// Property Listing route (Post Route for listing property)
router.post("/list-property", formLimit, ListProperty);
// router.get("/get-sale-force-token", GenerateSaleForceToken.generateSaleForceToken)

// Will Run Cors, main parser route
router.get("/parse-xml", ParseXml.parseXmlFromUrl);
router.get("/force-full-resync", ParseXml.forceFullResync);
router.get("/delete-properties", ParseXml.cleanupMissingProperties);
router.get(
  "/delete-agent-properties",
  ParseXml.moveAgentPropertiesAccordingToXmlOwnership,
);

module.exports = router;
