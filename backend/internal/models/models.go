package models

import "time"

type User struct {
	ID                uint      `gorm:"primaryKey" json:"id"`
	Name              string    `gorm:"size:120;not null" json:"name"`
	Email             string    `gorm:"size:180;uniqueIndex;not null" json:"email"`
	PasswordHash      string    `gorm:"size:255;not null" json:"-"`
	PreferredLanguage string    `gorm:"size:16;default:'en'" json:"preferred_language"`
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}

type BodySystem struct {
	ID             uint                  `gorm:"primaryKey" json:"id"`
	Slug           string                `gorm:"size:80;uniqueIndex;not null" json:"slug"`
	Name           string                `gorm:"size:140;not null" json:"name"`
	LatinName      string                `gorm:"size:160;not null" json:"latin_name"`
	Description    string                `gorm:"type:text;not null" json:"description"`
	ThumbnailURL   string                `gorm:"size:255" json:"thumbnail_url"`
	AccentColor    string                `gorm:"size:24;not null" json:"accent_color"`
	Has3DSupport   bool                  `gorm:"column:has_3d_support;not null;default:false" json:"has_3d_support"`
	SortOrder      int                   `gorm:"not null;default:0" json:"sort_order"`
	StructureCount int64                 `gorm:"-" json:"structure_count"`
	Structures     []AnatomicalStructure `gorm:"foreignKey:SystemID" json:"structures,omitempty"`
}

type AnatomicalStructure struct {
	ID                uint                `gorm:"primaryKey" json:"id"`
	Slug              string              `gorm:"size:100;uniqueIndex;not null" json:"slug"`
	Name              string              `gorm:"size:160;not null;index" json:"name"`
	LatinName         string              `gorm:"size:180;not null;index" json:"latin_name"`
	TA98Code          string              `gorm:"column:ta98_code;size:40;index" json:"ta98_code"`
	SystemID          uint                `gorm:"not null;index" json:"system_id"`
	System            *BodySystem         `gorm:"foreignKey:SystemID" json:"system,omitempty"`
	ParentStructureID *uint               `gorm:"index" json:"parent_structure_id,omitempty"`
	Region            string              `gorm:"size:100;not null;index" json:"region"`
	Layer             string              `gorm:"size:64;not null;index" json:"layer"`
	DifficultyLevel   string              `gorm:"size:32;not null;default:'beginner'" json:"difficulty_level"`
	Description       string              `gorm:"type:text;not null" json:"description"`
	Location          string              `gorm:"type:text;not null" json:"location"`
	PrimaryFunction   string              `gorm:"type:text;not null" json:"primary_function"`
	MeshName          string              `gorm:"size:120;index" json:"mesh_name"`
	ModelID           *uint               `gorm:"index" json:"model_id,omitempty"`
	Has3DMesh         bool                `gorm:"column:has_3d_mesh;not null;default:false" json:"has_3d_mesh"`
	CameraTargetJSON  string              `gorm:"column:camera_target_json;type:text" json:"camera_target_json,omitempty"`
	CreatedAt         time.Time           `json:"created_at"`
	UpdatedAt         time.Time           `json:"updated_at"`
	Details           []StructureDetail   `gorm:"foreignKey:StructureID" json:"details,omitempty"`
	Meshes            []ModelMesh         `gorm:"foreignKey:StructureID" json:"meshes,omitempty"`
	RelatedStructures []RelatedStructure  `gorm:"foreignKey:SourceStructureID" json:"related_structures,omitempty"`
}

type StructureDetail struct {
	ID          uint   `gorm:"primaryKey" json:"id"`
	StructureID uint   `gorm:"not null;index" json:"structure_id"`
	DetailType  string `gorm:"size:64;not null;index" json:"detail_type"`
	Title       string `gorm:"size:140;not null" json:"title"`
	Content     string `gorm:"type:text;not null" json:"content"`
	SortOrder   int    `gorm:"not null;default:0" json:"sort_order"`
}

type AnatomyModel struct {
	ID            uint        `gorm:"primaryKey" json:"id"`
	Name          string      `gorm:"size:140;uniqueIndex;not null" json:"name"`
	Version       string      `gorm:"size:32;not null" json:"version"`
	AssetURL      string      `gorm:"size:255;not null" json:"asset_url"`
	Format        string      `gorm:"size:16;not null" json:"format"`
	FileSize      int64       `gorm:"not null" json:"file_size"`
	ModelMetadata string      `gorm:"type:text" json:"model_metadata"`
	Status        string      `gorm:"size:32;not null" json:"status"`
	Meshes        []ModelMesh `gorm:"foreignKey:ModelID" json:"meshes,omitempty"`
}

type ModelMesh struct {
	ID                uint   `gorm:"primaryKey" json:"id"`
	ModelID           uint   `gorm:"not null;index" json:"model_id"`
	StructureID       uint   `gorm:"not null;index" json:"structure_id"`
	MeshName          string `gorm:"size:120;not null" json:"mesh_name"`
	MeshIdentifier    string `gorm:"size:120;uniqueIndex;not null" json:"mesh_identifier"`
	VisibilityDefault bool   `gorm:"not null;default:true" json:"visibility_default"`
}

type RelatedStructure struct {
	ID                uint                 `gorm:"primaryKey" json:"id"`
	SourceStructureID uint                 `gorm:"not null;index" json:"source_structure_id"`
	TargetStructureID uint                 `gorm:"not null;index" json:"target_structure_id"`
	RelationshipType  string               `gorm:"size:64;not null" json:"relationship_type"`
	TargetStructure   *AnatomicalStructure `gorm:"foreignKey:TargetStructureID" json:"target_structure,omitempty"`
}

type Bookmark struct {
	ID          uint                 `gorm:"primaryKey" json:"id"`
	UserID      uint                 `gorm:"not null;uniqueIndex:idx_user_structure_unique;index" json:"user_id"`
	StructureID uint                 `gorm:"not null;uniqueIndex:idx_user_structure_unique;index" json:"structure_id"`
	Structure   *AnatomicalStructure `gorm:"foreignKey:StructureID" json:"structure,omitempty"`
	CreatedAt   time.Time            `json:"created_at"`
}

type LearningPath struct {
	ID                 uint             `gorm:"primaryKey" json:"id"`
	Slug               string           `gorm:"size:100;uniqueIndex;not null" json:"slug"`
	Title              string           `gorm:"size:160;not null" json:"title"`
	Description        string           `gorm:"type:text;not null" json:"description"`
	DifficultyLevel    string           `gorm:"size:32;not null" json:"difficulty_level"`
	ThumbnailURL       string           `gorm:"size:255" json:"thumbnail_url"`
	ObjectivesJSON     string           `gorm:"column:objectives_json;type:text" json:"objectives_json,omitempty"`
	EstimatedMinutes   int              `gorm:"not null;default:30" json:"estimated_minutes"`
	RelatedSystemsJSON string           `gorm:"column:related_systems_json;type:text" json:"related_systems_json,omitempty"`
	Modules            []LearningModule `gorm:"foreignKey:LearningPathID" json:"modules,omitempty"`
	Lessons            []Lesson         `gorm:"foreignKey:LearningPathID" json:"lessons,omitempty"`
}

type LearningModule struct {
	ID             uint     `gorm:"primaryKey" json:"id"`
	LearningPathID uint     `gorm:"not null;index" json:"learning_path_id"`
	Slug           string   `gorm:"size:100;uniqueIndex;not null" json:"slug"`
	Title          string   `gorm:"size:160;not null" json:"title"`
	Description    string   `gorm:"type:text;not null" json:"description"`
	SortOrder      int      `gorm:"not null;default:0" json:"sort_order"`
	Lessons        []Lesson `gorm:"foreignKey:ModuleID" json:"lessons,omitempty"`
}

type Lesson struct {
	ID               uint              `gorm:"primaryKey" json:"id"`
	LearningPathID   uint              `gorm:"not null;index" json:"learning_path_id"`
	ModuleID         *uint             `gorm:"index" json:"module_id,omitempty"`
	Slug             *string           `gorm:"size:120;uniqueIndex" json:"slug,omitempty"`
	Title            string            `gorm:"size:160;not null" json:"title"`
	Description      string            `gorm:"type:text;not null" json:"description"`
	Content          string            `gorm:"type:text;not null" json:"content"`
	ObjectivesJSON   string            `gorm:"column:objectives_json;type:text" json:"objectives_json,omitempty"`
	EstimatedMinutes int               `gorm:"not null;default:10" json:"estimated_minutes"`
	CheckpointJSON   string            `gorm:"column:checkpoint_json;type:text" json:"checkpoint_json,omitempty"`
	ReferencesText   string            `gorm:"column:references_text;type:text" json:"references_text,omitempty"`
	SortOrder        int               `gorm:"not null;default:0" json:"sort_order"`
	Structures       []LessonStructure `gorm:"foreignKey:LessonID" json:"structures,omitempty"`
}

type LessonStructure struct {
	ID          uint                 `gorm:"primaryKey" json:"id"`
	LessonID    uint                 `gorm:"not null;uniqueIndex:idx_lesson_structure_unique;index" json:"lesson_id"`
	StructureID uint                 `gorm:"not null;uniqueIndex:idx_lesson_structure_unique;index" json:"structure_id"`
	Structure   *AnatomicalStructure `gorm:"foreignKey:StructureID" json:"structure,omitempty"`
	SortOrder   int                  `gorm:"not null;default:0" json:"sort_order"`
}

type Assessment struct {
	ID              uint           `gorm:"primaryKey" json:"id"`
	Slug            string         `gorm:"size:100;uniqueIndex;not null" json:"slug"`
	Title           string         `gorm:"size:160;not null" json:"title"`
	Description     string         `gorm:"type:text;not null" json:"description"`
	LearningPathID  *uint          `gorm:"index" json:"learning_path_id,omitempty"`
	LearningPath    *LearningPath  `gorm:"foreignKey:LearningPathID" json:"learning_path,omitempty"`
	ModuleID        *uint          `gorm:"index" json:"module_id,omitempty"`
	DifficultyLevel string         `gorm:"size:32;not null" json:"difficulty_level"`
	PassingScorePct int            `gorm:"not null;default:70" json:"passing_score_pct"`
	SortOrder       int            `gorm:"not null;default:0" json:"sort_order"`
	QuestionCount   int64          `gorm:"-" json:"question_count"`
	Questions       []QuizQuestion `gorm:"foreignKey:AssessmentID" json:"questions,omitempty"`
}

type QuizQuestion struct {
	ID              uint         `gorm:"primaryKey" json:"id"`
	AssessmentID    *uint        `gorm:"index" json:"assessment_id,omitempty"`
	Slug            *string      `gorm:"size:120;uniqueIndex" json:"slug,omitempty"`
	CategoryID      uint         `gorm:"not null;index" json:"category_id"`
	Category        *BodySystem  `gorm:"foreignKey:CategoryID" json:"category,omitempty"`
	StructureSlug   string       `gorm:"size:100;index" json:"structure_slug"`
	Question        string       `gorm:"type:text;not null" json:"question"`
	QuestionType    string       `gorm:"size:48;not null" json:"question_type"`
	DifficultyLevel string       `gorm:"size:32;not null" json:"difficulty_level"`
	Points          int          `gorm:"not null;default:1" json:"points"`
	SortOrder       int          `gorm:"not null;default:0" json:"sort_order"`
	Explanation     string       `gorm:"type:text;not null" json:"explanation"`
	ReferenceText   string       `gorm:"type:text" json:"reference_text,omitempty"`
	Options         []QuizOption `gorm:"foreignKey:QuestionID" json:"options,omitempty"`
}

type QuizOption struct {
	ID         uint   `gorm:"primaryKey" json:"id"`
	QuestionID uint   `gorm:"not null;index" json:"question_id"`
	OptionText string `gorm:"type:text;not null" json:"option_text"`
	IsCorrect  bool   `gorm:"not null;default:false" json:"-"`
	SortOrder  int    `gorm:"not null;default:0" json:"sort_order"`
}

type UserProgress struct {
	ID               uint       `gorm:"primaryKey" json:"id"`
	UserID           uint       `gorm:"not null;uniqueIndex:idx_user_lesson_unique;index" json:"user_id"`
	LessonID         uint       `gorm:"not null;uniqueIndex:idx_user_lesson_unique;index" json:"lesson_id"`
	CompletionStatus string     `gorm:"size:32;not null" json:"completion_status"`
	CompletedAt      *time.Time `json:"completed_at,omitempty"`
}

type QuizAttempt struct {
	ID             uint                `gorm:"primaryKey" json:"id"`
	UserID         uint                `gorm:"not null;index" json:"user_id"`
	QuizID         uint                `gorm:"not null;index" json:"quiz_id"`
	AssessmentID   *uint               `gorm:"index" json:"assessment_id,omitempty"`
	Assessment     *Assessment         `gorm:"foreignKey:AssessmentID" json:"assessment,omitempty"`
	Score          int                 `gorm:"not null" json:"score"`
	MaxScore       int                 `gorm:"not null;default:0" json:"max_score"`
	TotalQuestions int                 `gorm:"not null" json:"total_questions"`
	ScorePercent   float64             `gorm:"not null;default:0" json:"score_percent"`
	Passed         bool                `gorm:"not null;default:false" json:"passed"`
	AttemptNumber  int                 `gorm:"not null;default:1" json:"attempt_number"`
	CompletedAt    time.Time           `json:"completed_at"`
	Answers        []QuizAttemptAnswer `gorm:"foreignKey:AttemptID" json:"answers,omitempty"`
}

type QuizAttemptAnswer struct {
	ID                    uint          `gorm:"primaryKey" json:"id"`
	AttemptID             uint          `gorm:"not null;uniqueIndex:idx_attempt_question_unique;index" json:"attempt_id"`
	QuestionID            uint          `gorm:"not null;uniqueIndex:idx_attempt_question_unique;index" json:"question_id"`
	Question              *QuizQuestion `gorm:"foreignKey:QuestionID" json:"question,omitempty"`
	SelectedOptionIDsJSON string        `gorm:"column:selected_option_ids_json;type:text" json:"selected_option_ids_json,omitempty"`
	SelectedStructureSlug string        `gorm:"size:100" json:"selected_structure_slug,omitempty"`
	IsCorrect             bool          `gorm:"not null;default:false" json:"is_correct"`
	PointsEarned          int           `gorm:"not null;default:0" json:"points_earned"`
	MaxPoints             int           `gorm:"not null;default:1" json:"max_points"`
}

type FlashcardDeck struct {
	ID              uint          `gorm:"primaryKey" json:"id"`
	Slug            string        `gorm:"size:100;uniqueIndex;not null" json:"slug"`
	Title           string        `gorm:"size:160;not null" json:"title"`
	Description     string        `gorm:"type:text;not null" json:"description"`
	LearningPathID  *uint         `gorm:"index" json:"learning_path_id,omitempty"`
	LearningPath    *LearningPath `gorm:"foreignKey:LearningPathID" json:"learning_path,omitempty"`
	DifficultyLevel string        `gorm:"size:32;not null" json:"difficulty_level"`
	SortOrder       int           `gorm:"not null;default:0" json:"sort_order"`
	CardCount       int64         `gorm:"-" json:"card_count"`
	Cards           []Flashcard   `gorm:"foreignKey:DeckID" json:"cards,omitempty"`
}

type Flashcard struct {
	ID          uint                 `gorm:"primaryKey" json:"id"`
	DeckID      uint                 `gorm:"not null;index" json:"deck_id"`
	Slug        string               `gorm:"size:120;uniqueIndex;not null" json:"slug"`
	StructureID *uint                `gorm:"index" json:"structure_id,omitempty"`
	Structure   *AnatomicalStructure `gorm:"foreignKey:StructureID" json:"structure,omitempty"`
	Prompt      string               `gorm:"type:text;not null" json:"prompt"`
	Answer      string               `gorm:"type:text;not null" json:"answer"`
	Hint        string               `gorm:"type:text" json:"hint,omitempty"`
	CardType    string               `gorm:"size:32;not null;default:'identification'" json:"card_type"`
	SortOrder   int                  `gorm:"not null;default:0" json:"sort_order"`
}

type FlashcardReview struct {
	ID           uint       `gorm:"primaryKey" json:"id"`
	UserID       uint       `gorm:"not null;uniqueIndex:idx_user_flashcard_unique;index" json:"user_id"`
	FlashcardID  uint       `gorm:"not null;uniqueIndex:idx_user_flashcard_unique;index" json:"flashcard_id"`
	Flashcard    *Flashcard `gorm:"foreignKey:FlashcardID" json:"flashcard,omitempty"`
	Rating       string     `gorm:"size:16;not null" json:"rating"`
	ReviewCount  int        `gorm:"not null;default:1" json:"review_count"`
	Streak       int        `gorm:"not null;default:0" json:"streak"`
	IntervalDays int        `gorm:"not null;default:0" json:"interval_days"`
	NextReviewAt time.Time  `gorm:"not null;index" json:"next_review_at"`
	ReviewedAt   time.Time  `gorm:"not null" json:"reviewed_at"`
}

type ContentTranslation struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	EntityType  string    `gorm:"size:48;not null;uniqueIndex:idx_translation_lookup" json:"entity_type"`
	EntitySlug  string    `gorm:"size:120;not null;uniqueIndex:idx_translation_lookup" json:"entity_slug"`
	Language    string    `gorm:"size:16;not null;uniqueIndex:idx_translation_lookup" json:"language"`
	Title       string    `gorm:"size:200;not null" json:"title"`
	Description string    `gorm:"type:text" json:"description,omitempty"`
	BodyJSON    string    `gorm:"column:body_json;type:text" json:"body_json,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type AssistantMessage struct {
	ID                   uint      `gorm:"primaryKey" json:"id"`
	UserID               uint      `gorm:"not null;index" json:"user_id"`
	Role                 string    `gorm:"size:16;not null" json:"role"`
	Content              string    `gorm:"type:text;not null" json:"content"`
	Language             string    `gorm:"size:16;not null;default:'en'" json:"language"`
	ContextStructureSlug string    `gorm:"size:100" json:"context_structure_slug,omitempty"`
	CitationsJSON        string    `gorm:"column:citations_json;type:text" json:"citations_json,omitempty"`
	Refused              bool      `gorm:"not null;default:false" json:"refused"`
	CreatedAt            time.Time `json:"created_at"`
}
