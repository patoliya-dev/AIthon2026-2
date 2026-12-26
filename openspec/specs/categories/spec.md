# categories Specification

## Purpose
Lets a user create, list and delete the categories that todos can be grouped under. A category is `{ id, name }`, where `id` is text set by the app.

## Requirements

### Requirement: Create a category
POST /categories SHALL create a category and return 201 with `{ id, name }`. The name SHALL be trimmed of surrounding spaces and otherwise saved as sent.

#### Scenario: AC1 Create
- **WHEN** a client sends POST /categories with `{"name": " Work "}`
- **THEN** the response is 201 with a text `id` and `name` equal to `Work`

### Requirement: Category name is required
POST /categories SHALL return 400 `Category name is required` when the name is missing, null, not text, empty or made only of spaces.

#### Scenario: AC5 Invalid name
- **WHEN** a client sends POST /categories with `{}`, `{"name": null}`, `{"name": 5}`, `{"name": ""}` or `{"name": "   "}`
- **THEN** the response is 400 `{"error": "Category name is required"}`

### Requirement: Category name is unique
POST /categories SHALL return 409 `Category already exists` when a category has the same name after trimming, ignoring case in any alphabet and treating equivalent Unicode encodings of a letter as the same.

#### Scenario: AC5 Duplicate in another case with spaces
- **WHEN** category `work` exists and a client sends POST /categories with `{"name": " Work "}`
- **THEN** the response is 409 `{"error": "Category already exists"}`

#### Scenario: AC5 Duplicate with non-English letters
- **WHEN** category `École` exists and a client sends POST /categories with `{"name": "école"}`
- **THEN** the response is 409 `{"error": "Category already exists"}`

#### Scenario: AC5 Duplicate in another Unicode encoding
- **WHEN** category `École` exists with `É` as one code point (U+00C9) and a client sends POST /categories with the same name written as `E` followed by U+0301
- **THEN** the response is 409 `{"error": "Category already exists"}`

#### Scenario: AC1 Name of a deleted category
- **WHEN** category `Work` was deleted and a client sends POST /categories with `{"name": "Work"}`
- **THEN** the response is 201

### Requirement: List categories
GET /categories SHALL return 200 with `{"data": [...]}` holding every category in the order they were created.

#### Scenario: AC1 List
- **WHEN** categories `Work` and then `Home` are created and a client sends GET /categories
- **THEN** the response is 200 and `data` holds `Work` then `Home`, each with only `id` and `name`

#### Scenario: AC1 Empty list
- **WHEN** no category exists and a client sends GET /categories
- **THEN** the response is 200 `{"data": []}`

### Requirement: Delete a category
DELETE /categories/{id} SHALL delete the category and return 204 with no body. It SHALL return 404 `Category not found` when the id does not exist.

#### Scenario: AC1 Delete
- **WHEN** a client sends DELETE /categories/{id} for a category no todo uses
- **THEN** the response is 204 with no body and GET /categories no longer lists it

#### Scenario: AC5 Unknown category
- **WHEN** a client sends DELETE /categories/{id} with an id that does not exist or was already deleted
- **THEN** the response is 404 `{"error": "Category not found"}`

### Requirement: A category in use cannot be deleted
DELETE /categories/{id} SHALL return 409 `Category is in use` while any todo, whatever its status, has that category.

#### Scenario: AC4 Category in use
- **WHEN** a todo has the category and a client sends DELETE /categories/{id}
- **THEN** the response is 409 `{"error": "Category is in use"}` and the category still exists

#### Scenario: AC4 Category no longer in use
- **WHEN** the only todo with the category is deleted, or its `categoryId` is cleared or changed, and a client sends DELETE /categories/{id}
- **THEN** the response is 204
