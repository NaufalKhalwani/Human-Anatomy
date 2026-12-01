export type KnowledgeLevel = "beginner" | "intermediate" | "advanced";

export type CameraView = "front" | "back" | "left" | "right" | "reset" | "focus";

export type ClippingAxis = "none" | "sagittal" | "coronal" | "axial";

export interface ClippingPlaneState {
  axis: ClippingAxis;
  offset: number;
  inverted: boolean;
}

export type LayerId =
  | "skeletal"
  | "deep-muscular"
  | "superficial-muscular"
  | "internal-organs"
  | "nervous"
  | "vascular";

export interface BodySystem {
  id: number;
  slug: string;
  name: string;
  latin_name: string;
  description: string;
  thumbnail_url?: string;
  accent_color: string;
  has_3d_support: boolean;
  sort_order: number;
  structure_count: number;
  structures?: AnatomicalStructure[];
}

export interface StructureDetail {
  id: number;
  structure_id: number;
  detail_type: string;
  title: string;
  content: string;
  sort_order: number;
}

export interface ModelMesh {
  id: number;
  model_id: number;
  structure_id: number;
  mesh_name: string;
  mesh_identifier: string;
  visibility_default: boolean;
}

export interface RelatedStructureItem {
  id: number;
  source_structure_id: number;
  target_structure_id: number;
  relationship_type: string;
  target_structure?: AnatomicalStructure;
}

export interface AnatomicalStructure {
  id: number;
  slug: string;
  name: string;
  latin_name: string;
  ta98_code: string;
  system_id: number;
  system?: BodySystem;
  parent_structure_id?: number | null;
  region: string;
  layer: LayerId | string;
  difficulty_level: KnowledgeLevel;
  description: string;
  location: string;
  primary_function: string;
  mesh_name: string;
  model_id?: number | null;
  has_3d_mesh: boolean;
  camera_target_json?: string;
  details?: StructureDetail[];
  meshes?: ModelMesh[];
  related_structures?: RelatedStructureItem[];
}

export interface AnatomyModelRecord {
  id: number;
  name: string;
  version: string;
  asset_url: string;
  format: string;
  file_size: number;
  model_metadata: string;
  status: string;
  meshes?: ModelMesh[];
}

export interface LessonStructure {
  id: number;
  lesson_id: number;
  structure_id: number;
  sort_order: number;
  structure?: AnatomicalStructure;
}

export interface Lesson {
  id: number;
  learning_path_id: number;
  module_id?: number | null;
  slug?: string | null;
  title: string;
  description: string;
  content: string;
  objectives_json?: string;
  estimated_minutes?: number;
  checkpoint_json?: string;
  references_text?: string;
  sort_order: number;
  structures?: LessonStructure[];
}

export interface LearningModule {
  id: number;
  learning_path_id: number;
  slug: string;
  title: string;
  description: string;
  sort_order: number;
  lessons: Lesson[];
}

export interface LearningPath {
  id: number;
  slug: string;
  title: string;
  description: string;
  difficulty_level: KnowledgeLevel;
  thumbnail_url?: string;
  objectives_json?: string;
  estimated_minutes?: number;
  related_systems_json?: string;
  modules?: LearningModule[];
  lessons: Lesson[];
}

export interface UserProgressRecord {
  id: number;
  user_id: number;
  lesson_id: number;
  completion_status: "in_progress" | "completed";
  completed_at?: string | null;
}

export interface BookmarkRecord {
  id: number;
  user_id: number;
  structure_id: number;
  structure?: AnatomicalStructure;
  created_at: string;
}

export type AssessmentQuestionType =
  | "multiple_choice"
  | "true_false"
  | "multi_select"
  | "identify_3d";

export interface AssessmentSummary {
  id: number;
  slug: string;
  title: string;
  description: string;
  learning_path_id?: number | null;
  difficulty_level: KnowledgeLevel;
  passing_score_pct: number;
  sort_order: number;
  question_count: number;
}

export interface AssessmentOption {
  id: number;
  option_text: string;
  sort_order: number;
}

export interface AssessmentQuestion {
  id: number;
  slug?: string | null;
  category_id: number;
  system_slug?: string;
  question: string;
  question_type: AssessmentQuestionType;
  difficulty_level: KnowledgeLevel;
  points: number;
  sort_order: number;
  options?: AssessmentOption[];
}

export interface AssessmentDetail extends AssessmentSummary {
  max_score: number;
  questions: AssessmentQuestion[];
}

export interface AssessmentAnswerPayload {
  question_id: number;
  selected_option_id?: number;
  selected_option_ids?: number[];
  selected_structure_slug?: string;
}

export interface GradedAnswerReview {
  question_id: number;
  question: string;
  question_type: AssessmentQuestionType;
  selected_option_ids?: number[];
  selected_structure_slug?: string;
  correct_option_ids?: number[];
  correct_structure_slug?: string;
  is_correct: boolean;
  points_earned: number;
  max_points: number;
  explanation: string;
  reference_text?: string;
}

export interface GradedAttemptResult {
  id: number;
  user_id: number;
  assessment_id: number;
  assessment_slug: string;
  assessment_title: string;
  score: number;
  max_score: number;
  total_questions: number;
  score_percent: number;
  passing_score_pct: number;
  passed: boolean;
  attempt_number: number;
  completed_at: string;
  review: GradedAnswerReview[];
}

export interface AssessmentAttemptSummary {
  id: number;
  user_id: number;
  quiz_id: number;
  assessment_id?: number | null;
  assessment?: AssessmentSummary;
  score: number;
  max_score: number;
  total_questions: number;
  score_percent: number;
  passed: boolean;
  attempt_number: number;
  completed_at: string;
}

export type FlashcardRating = "again" | "good" | "easy";

export interface FlashcardDeckSummary {
  id: number;
  slug: string;
  title: string;
  description: string;
  learning_path_id?: number | null;
  difficulty_level: KnowledgeLevel;
  sort_order: number;
  card_count: number;
}

export interface FlashcardItem {
  id: number;
  deck_id: number;
  slug: string;
  structure_id?: number | null;
  structure?: AnatomicalStructure;
  prompt: string;
  answer: string;
  hint?: string;
  card_type: string;
  sort_order: number;
}

export interface FlashcardDeckDetail extends FlashcardDeckSummary {
  cards: FlashcardItem[];
}

export interface FlashcardReviewRecord {
  id: number;
  user_id: number;
  flashcard_id: number;
  flashcard?: FlashcardItem;
  rating: FlashcardRating;
  review_count: number;
  streak: number;
  interval_days: number;
  next_review_at: string;
  reviewed_at: string;
}

export interface FlashcardReviewSummary {
  total_reviewed: number;
  due_count: number;
  mastered_count: number;
}

export interface FlashcardReviewsResponse {
  data: FlashcardReviewRecord[];
  summary: FlashcardReviewSummary;
}

export interface PathProgressSummary {
  id: number;
  slug: string;
  title: string;
  difficulty_level: KnowledgeLevel;
  completed_lessons: number;
  total_lessons: number;
  completion_pct: number;
  next_lesson_id?: number | null;
  next_lesson_title?: string;
}

export interface MilestoneBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface LearningSummaryResponse {
  lessons: {
    completed_lessons: number;
    in_progress_lessons: number;
    total_lessons: number;
    completion_pct: number;
    paths: PathProgressSummary[];
  };
  assessments: {
    total_attempts: number;
    passed_assessments: number;
    total_assessments: number;
    average_score_pct: number;
    best_score_pct: number;
    recent_attempts: AssessmentAttemptSummary[];
  };
  flashcards: {
    total_cards: number;
    total_reviewed: number;
    due_count: number;
    mastered_count: number;
  };
  bookmarks: {
    count: number;
    items: BookmarkRecord[];
  };
  milestones: MilestoneBadge[];
}

export interface CitedStructure {
  slug: string;
  name: string;
  latin_name: string;
  ta98_code: string;
  system_slug?: string;
  has_3d_mesh: boolean;
}

export interface CitedLesson {
  id: number;
  title: string;
  path_slug?: string;
}

export interface AssistantCitations {
  structures: CitedStructure[];
  lessons: CitedLesson[];
  references: string[];
}

export interface AssistantMessageItem {
  id: number;
  role: "user" | "assistant";
  content: string;
  language: "en" | "id";
  context_structure_slug?: string;
  citations: AssistantCitations;
  refused: boolean;
  created_at: string;
}

export interface AssistantTurnResponse {
  user_message: AssistantMessageItem;
  assistant_message: AssistantMessageItem;
  mode: "grounded_rag_local" | "grounded_rag_llm";
  grounded: boolean;
  refused: boolean;
  refusal_reason?: string;
  disclaimer: string;
  citations: AssistantCitations;
}

export interface AssistantStatusResponse {
  available: boolean;
  mode: "grounded_rag_local" | "grounded_rag_llm";
  supported_languages: string[];
  verified_structures: number;
  educational_only: boolean;
  rate_limit_per_min: number;
}

export interface QuizOption {
  id: number;
  question_id: number;
  option_text: string;
  is_correct?: boolean;
}

export interface QuizQuestion {
  id: number;
  category_id: number;
  category?: BodySystem;
  structure_slug: string;
  question: string;
  question_type: string;
  difficulty_level: KnowledgeLevel;
  explanation: string;
  options: QuizOption[];
}

export interface ValidatedMeshInfo {
  meshIdentifier: string;
  systemSlug: string;
  layer: string;
  vertexCount: number;
  triangleCount: number;
}

export interface ModelValidationSummary {
  modelUrl: string;
  validHeader: boolean;
  fileSizeBytes: number;
  meshCount: number;
  verifiedIds: string[];
  unmappedMeshIds: string[];
  totalVertices: number;
  totalTriangles: number;
  meshes: ValidatedMeshInfo[];
}
