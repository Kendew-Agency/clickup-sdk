# @kendew-agency/clickup-sdk

A type-safe Node.js SDK for the ClickUp API, built with TypeScript.

> **⚠️ Work in Progress**: This SDK is under active development. Not all ClickUp API methods are implemented yet. Check the [API Methods](#api-methods) section below for currently available endpoints. Some endpoints may also miss some functions.

> **📝 Note on ClickUp API**: The actual data returned by ClickUp's API may sometimes differ from their official documentation. We strive to keep our types accurate based on real-world API responses, but discrepancies may occur. Please report any type mismatches you encounter.

## Installation

```bash
npm install @kendew-agency/clickup-sdk
```

```bash
pnpm add @kendew-agency/clickup-sdk
```

```bash
yarn add @kendew-agency/clickup-sdk
```

## Quick Start

```typescript
import { ClickUp } from "@kendew-agency/clickup-sdk";

const clickup = new ClickUp({
  apiToken: "your_api_token_here",
});

// Get authorized user
const user = await clickup.authorization.getAuthorizedUser();

// Get tasks from a list
const tasks = await clickup.tasks.getTasks("list_id");

// Create a task
const newTask = await clickup.tasks.createTask("list_id", {
  name: "My new task",
  description: "Task description",
});
```

## Authentication

The SDK supports two authentication methods:

### Personal API Token

Generate a personal API token from your ClickUp settings:

```typescript
const clickup = new ClickUp({
  apiToken: "pk_your_personal_token",
});
```

### OAuth Token

Use OAuth for user-specific access. The `apiToken` is optional, so you can
create an instance without a token, exchange the authorization code for an
access token, and then create a new instance with that token using
`withConfig`:

```typescript
// Create an instance without a token
const clickup = new ClickUp();

// Exchange authorization code for access token
const tokenResponse = await clickup.authorization.getAccessToken({
  client_id: "your_client_id",
  client_secret: "your_client_secret",
  code: "authorization_code",
});

if (tokenResponse.error) {
  throw new Error(tokenResponse.error.message);
}

// Create an authenticated instance with the OAuth token
const authenticated = clickup.withConfig({
  apiToken: tokenResponse.data.access_token,
});
```

`authorization.getAccessToken` does not require a token. Every other API method
needs one (see [Error Handling](#error-handling)).

## Configuration

### Basic Configuration

```typescript
const clickup = new ClickUp({
  apiToken: "your_token",
});
```

### Custom Headers

Add plain HTTP headers to all requests:

```typescript
const clickup = new ClickUp({
  apiToken: "your_token",
  headers: {
    "X-Custom-Header": "value",
  },
});
```

`headers` are sent to ClickUp as HTTP headers. They do not affect `fetch`
options such as Next.js cache tags. Use [Fetch Options](#fetch-options) for
that. An `Authorization` header set here is ignored, because the SDK sets it
from `apiToken`.

### Fetch Options

Use `fetchOptions` to pass options to the underlying `fetch` call on every
request. For Next.js, set cache tags and revalidation with `next`:

```typescript
const clickup = new ClickUp({
  apiToken: "your_token",
  fetchOptions: {
    next: { tags: ["clickup"], revalidate: 60 },
  },
});
```

Other standard `fetch` options work too, such as `cache` and `signal`:

```typescript
const clickup = new ClickUp({
  apiToken: "your_token",
  fetchOptions: {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  },
});
```

Notes:

- `method`, `headers` and `body` are controlled by the SDK. They are rejected
  by the types and ignored at runtime.
- A `signal` is shared by every request made with the instance. Once it
  aborts, all later requests from that instance fail too.
- `withConfig` replaces `fetchOptions` as a whole. It does not merge:

```typescript
const base = new ClickUp({
  apiToken: "your_token",
  fetchOptions: { cache: "force-cache", next: { tags: ["a"] } },
});

// `cache` is dropped, only the tags remain
const other = base.withConfig({ fetchOptions: { next: { tags: ["b"] } } });
```

### Configuration Override

Create a new instance with modified configuration:

```typescript
const clickupWithCustomHeaders = clickup.withConfig({
  headers: {
    "X-Request-ID": "unique-id",
  },
});
```

## API Methods

### Currently Implemented

The following API endpoints are currently implemented in this SDK:

- **Authorization**: OAuth token exchange, get authorized user, get authorized workspaces
- **Tasks**: Get, create, update, delete tasks, filtered team tasks, merge tasks, time in status, create from template, manage dependencies and links
- **Comments**: Task, list, and chat view comments with threading and attachment support
- **Attachments**: Upload task attachments
- **Custom Task Types**: Get workspace custom task types
- **Spaces**: Get, create, update, delete spaces
- **Folders**: Get, create, update, delete folders, create from template, move folders
- **Lists**: Get, create, update, delete lists, add/remove tasks, create from template
- **Goals**: Get, create, update, delete goals, manage key results
- **Tags**: Get, create, update, delete tags, add/remove task tags
- **Custom Fields**: Get list/folder/space/workspace fields, set and remove values

Additional ClickUp API endpoints will be added in future releases. Contributions are welcome!

### Authorization

```typescript
// Get access token via OAuth
const token = await clickup.authorization.getAccessToken({
  client_id: "your_client_id",
  client_secret: "your_client_secret",
  code: "authorization_code",
});

// Get authorized user information
const user = await clickup.authorization.getAuthorizedUser();

// Get workspaces available to the authenticated user
const workspaces = await clickup.authorization.getAuthorizedWorkspaces();
```

### Tasks

```typescript
// Get tasks from a list
const tasks = await clickup.tasks.getTasks("list_id", {
  page: 0,
  order_by: "created",
  reverse: true,
  subtasks: true,
  include_closed: false,
});

// Get a single task
const task = await clickup.tasks.getTask("task_id");

// Create a task
const newTask = await clickup.tasks.createTask("list_id", {
  name: "Task name",
  description: "Task description",
  assignees: [123],
  tags: ["tag1"],
  status: "Open",
  priority: 3,
  due_date: 1508369194377,
  notify_all: true,
});

// Update a task
const updated = await clickup.tasks.updateTask("task_id", {
  name: "Updated name",
  status: "In Progress",
  priority: 2,
});

// Delete a task
await clickup.tasks.deleteTask("task_id");

// Add task dependency
await clickup.tasks.addDependency("task_id", {
  depends_on: "other_task_id",
});

// Delete task dependency
await clickup.tasks.deleteDependency("task_id", {
  depends_on: "other_task_id",
});

// Add task link
await clickup.tasks.addTaskLink("task_id", {
  links_to: "other_task_id",
});

// Delete task link
await clickup.tasks.deleteTaskLink("task_id", {
  links_to: "other_task_id",
});

// Get tasks filtered across a whole team
const teamTasks = await clickup.tasks.getFilteredTeamTasks("team_id", {
  statuses: ["Open"],
  assignees: ["123"],
  include_closed: false,
});

// Merge one or more source tasks into a target task
await clickup.tasks.mergeTasks("target_task_id", {
  source_task_ids: ["source_task_1", "source_task_2"],
});

// Get how long a task has spent in each status
const timeInStatus = await clickup.tasks.getTaskTimeInStatus("task_id");

// Get time in status for multiple tasks at once
const bulkTimeInStatus = await clickup.tasks.getBulkTasksTimeInStatus({
  task_ids: ["task_1", "task_2"],
});

// Create a task from a task template
const fromTemplate = await clickup.tasks.createTaskFromTemplate(
  "list_id",
  "template_id",
  { name: "Task from template" },
);
```

### Comments

```typescript
// Get task comments (paginated, max 25 per request)
const comments = await clickup.comments.getTaskComments("task_id");

// Create task comment (plain text)
const comment = await clickup.comments.createTaskComment("task_id", {
  comment_text: "This is a comment",
  notify_all: true,
});

// Create task comment (rich formatting)
await clickup.comments.createTaskComment("task_id", {
  comment: [
    { text: "Important: ", attributes: { bold: true } },
    { text: "Check this ", attributes: {} },
    { text: "link", attributes: { link: "https://clickup.com/docs" } },
    { text: "\n", attributes: { list: { list: "bullet" } } },
  ],
  notify_all: true,
});

// Comment with emoji and user mention
await clickup.comments.createTaskComment("task_id", {
  comment: [
    { text: "Great work " },
    { text: "\u{1F44D}", type: "emoticon", emoticon: { code: "1f44d" } },
    { text: " " },
    { type: "tag", user: { id: 1234567 } },
    { text: "\n" },
  ],
  notify_all: false,
});

// Update comment
await clickup.comments.updateComment("comment_id", {
  comment_text: "Updated comment",
});

// Update comment (rich formatting)
await clickup.comments.updateComment("comment_id", {
  comment: [
    { text: "Updated with " },
    { text: "formatting", attributes: { italic: true } },
    { text: "\n" },
  ],
});

// Delete comment
await clickup.comments.deleteComment("comment_id");

// Get threaded comments
const replies = await clickup.comments.getThreadedComments("comment_id");

// Create threaded comment
await clickup.comments.createThreadedComment("comment_id", {
  comment_text: "Reply to comment",
  notify_all: false,
});

// Get chat view comments
const chatComments = await clickup.comments.getChatViewComments("view_id");

// Create chat view comment
await clickup.comments.createChatViewComment("view_id", {
  comment_text: "Chat message",
  notify_all: true,
});

// Get list comments
const listComments = await clickup.comments.getListComments("list_id");

// Create list comment
await clickup.comments.createListComment("list_id", {
  comment_text: "List comment",
  notify_all: true,
});
```

#### Type Guards for Comment Elements

When reading comments, use the exported type guards to narrow element types:

```typescript
import {
  isAttachmentElement,
  isEmoticonElement,
  isImageElement,
  isTagElement,
  isTextElement,
} from "@kendew-agency/clickup-sdk";

const result = await clickup.comments.getTaskComments("task_id");
if (result.data) {
  for (const comment of result.data.comments) {
    for (const el of comment.comment) {
      if (isEmoticonElement(el)) {
        console.log("Emoji:", el.emoticon.code);
      } else if (isTagElement(el)) {
        console.log("Mentioned user:", el.user.id);
      } else if (isTextElement(el)) {
        console.log("Text:", el.text, el.attributes);
      } else if (isAttachmentElement(el)) {
        console.log("Attachment:", el.attachment.url);
      } else if (isImageElement(el)) {
        console.log("Image:", el.image.url, el.image.width, el.image.height);
      }
    }
  }
}
```

#### Creating Comments with Attachments

Upload files and create a comment with attachments in a single call:

```typescript
// Single attachment
await clickup.comments.createTaskCommentWithAttachment("task_id", {
  files: [myFile],
  notify_all: true,
});

// Multiple attachments with existing comment text
await clickup.comments.createTaskCommentWithAttachment("task_id", {
  files: [file1, file2, file3],
  comment: [{ text: "See attached files" }],
  notify_all: false,
});
```

You can also use the `buildAttachmentElement` utility directly if you need more control:

```typescript
import { buildAttachmentElement } from "@kendew-agency/clickup-sdk";

const uploadResponse = await clickup.attachments.createTaskAttachment(
  "task_id",
  { attachment: myFile },
);

if (uploadResponse.data) {
  const element = buildAttachmentElement(uploadResponse.data);
  // Use element in a comment body
}
```

### Attachments

```typescript
// Upload task attachment
const attachment = await clickup.attachments.createTaskAttachment(
  "task_id",
  {
    attachment: newFile, // File object
  },
);
```

### Custom Task Types

```typescript
// Get workspace custom task types
const taskTypes = await clickup.customTaskTypes.getCustomTaskTypes(
  "workspace_id",
);
```

### Spaces

```typescript
// Get spaces in a workspace
const spaces = await clickup.spaces.getSpaces("workspace_id", {
  archived: false,
});

// Get a single space
const space = await clickup.spaces.getSpace("space_id");

// Create a space
const newSpace = await clickup.spaces.createSpace("workspace_id", {
  name: "New Space",
  multiple_assignees: true,
  features: {
    due_dates: { enabled: true },
    time_tracking: { enabled: true },
  },
});

// Update a space
await clickup.spaces.updateSpace("space_id", {
  name: "Updated Space",
});

// Delete a space
await clickup.spaces.deleteSpace("space_id");
```

### Folders

```typescript
// Get folders in a space
const folders = await clickup.folders.getFolders("space_id", {
  archived: false,
});

// Get a single folder
const folder = await clickup.folders.getFolder("folder_id");

// Create a folder
const newFolder = await clickup.folders.createFolder("space_id", {
  name: "New Folder",
});

// Update a folder
await clickup.folders.updateFolder("folder_id", {
  name: "Updated Folder",
});

// Delete a folder
await clickup.folders.deleteFolder("folder_id");

// Create a folder from a template within a space
const templatedFolder = await clickup.folders.createFolderFromTemplate(
  "space_id",
  "template_id",
  {
    name: "New Folder from Template",
  },
);

// Move a folder to another space or folder
await clickup.folders.moveFolder("folder_id", {
  space_id: "destination_space_id",
});
```

### Lists

```typescript
// Get lists in a folder
const lists = await clickup.lists.getLists("folder_id", {
  archived: false,
});

// Get folderless lists in a space
const folderlessLists = await clickup.lists.getFolderlessLists("space_id", {
  archived: false,
});

// Get a single list
const list = await clickup.lists.getList("list_id");

// Create a list
const newList = await clickup.lists.createList("folder_id", {
  name: "New List",
  content: "List description",
  priority: 1,
  status: "active",
});

// Update a list
await clickup.lists.updateList("list_id", {
  name: "Updated List",
});

// Delete a list
await clickup.lists.deleteList("list_id");

// Add an existing task to an additional list
// (requires the "Tasks in Multiple Lists" ClickApp to be enabled)
await clickup.lists.addTaskToList("list_id", "task_id");

// Remove a task from an additional list
await clickup.lists.removeTaskFromList("list_id", "task_id");

// Create a list from a template within a folder
const templatedList = await clickup.lists.createListFromTemplate(
  "folder_id",
  "template_id",
  { name: "New List from Template" },
);

// Create a folderless list from a template within a space
const templatedSpaceList = await clickup.lists.createListFromTemplateInSpace(
  "space_id",
  "template_id",
  { name: "New Folderless List from Template" },
);
```

### Goals

```typescript
// Get goals in a workspace
const goals = await clickup.goals.getGoals(123456);

// Get a single goal
const goal = await clickup.goals.getGoal("goal_id");

// Create a goal
const newGoal = await clickup.goals.createGoal(123456, {
  name: "Q1 Goals",
  due_date: 1609459200000,
  description: "First quarter objectives",
  multiple_owners: true,
  owners: [123],
  color: "#32a852",
});

// Update a goal
await clickup.goals.updateGoal("goal_id", {
  name: "Updated Goal",
});

// Delete a goal
await clickup.goals.deleteGoal("goal_id");

// Add a key result (target) to a goal
await clickup.goals.createKeyResult("goal_id", {
  name: "Increase signups",
  owners: [123],
  type: "number",
  steps_start: 0,
  steps_end: 100,
  unit: "signups",
  task_ids: [],
  list_ids: [],
});

// Edit an existing key result
await clickup.goals.editKeyResult("key_result_id", {
  steps_current: 50,
  note: "Halfway there",
});

// Delete a key result
await clickup.goals.deleteKeyResult("key_result_id");
```

### Tags

```typescript
// Get tags in a space
const tags = await clickup.tags.getTags("space_id");

// Create a tag
const newTag = await clickup.tags.createTag("space_id", {
  name: "urgent",
});

// Update a tag
await clickup.tags.updateTag("space_id", "tag_name", {
  name: "high-priority",
});

// Delete a tag
await clickup.tags.deleteTag("space_id", "tag_name");

// Add tag to task
await clickup.tags.addTagToTask("task_id", "urgent");

// Add tag to task using a custom task ID
await clickup.tags.addTagToTask("CUSTOM-123", "urgent", {
  custom_task_ids: true,
  team_id: 123,
});

// Remove tag from task
await clickup.tags.removeTagFromTask("task_id", "urgent");
```

### Custom Fields

```typescript
// Get custom fields accessible in a list
const listFields = await clickup.customFields.getListCustomFields("list_id");

// Get custom fields available in a folder
const folderFields = await clickup.customFields.getFolderCustomFields(
  "folder_id",
);

// Get custom fields created at the space level
const spaceFields = await clickup.customFields.getSpaceCustomFields("space_id");

// Get custom fields created at the workspace level
const workspaceFields = await clickup.customFields.getWorkspaceCustomFields(
  "team_id",
);

// Set a custom field value on a task. `type` selects which `value` shape is
// accepted, so a mismatch is a compile error. `type` is not sent to the API.
await clickup.customFields.setCustomFieldValue("task_id", "field_id", {
  type: "short_text",
  value: "custom value",
});

// Date: Unix time in milliseconds. Set `value_options.time` to keep the time.
await clickup.customFields.setCustomFieldValue("task_id", "date_field_id", {
  type: "date",
  value: 1767225600000,
  value_options: { time: true },
});

// Users, tasks and relationship fields take ids to add and remove
await clickup.customFields.setCustomFieldValue("task_id", "users_field_id", {
  type: "users",
  value: { add: [123], rem: [456] },
});

// With a custom task ID
await clickup.customFields.setCustomFieldValue("CUSTOM-123", "field_id", {
  type: "number",
  value: 5,
  custom_task_ids: true,
  team_id: 1234567,
});

// Remove a custom field value from a task
await clickup.customFields.removeCustomFieldValue("task_id", "field_id");
```

Supported `type` values: `url`, `drop_down`, `labels`, `email`, `phone`, `date`,
`short_text`, `text`, `long_text` (deprecated, use `text`), `checkbox`,
`number`, `currency`, `tasks`, `relationship`, `users`, `emoji`,
`manual_progress` and `location`. `automatic_progress` fields are read-only and
cannot be set. Import `CustomFieldValueInput` for the full union.

#### Set custom fields when creating a task

```typescript
await clickup.tasks.createTask("list_id", {
  name: "Task with custom fields",
  custom_fields: [
    { id: "field_id", type: "short_text", value: "custom value" },
    { id: "number_field_id", type: "number", value: 5 },
  ],
});
```

#### Read a custom field value

```typescript
import { retrieveCustomFieldValue } from "@kendew-agency/clickup-sdk";

const result = await clickup.tasks.getTask("task_id");

if (result.data) {
  const field = retrieveCustomFieldValue(result.data.custom_fields, "field_id");
  console.log(field?.value);
}
```

#### Filter tasks by custom fields

Use the `cf` builders to create typed filters and `serializeCustomFieldFilters`
to turn them into the `custom_fields` query parameter:

```typescript
import { cf, serializeCustomFieldFilters } from "@kendew-agency/clickup-sdk";

const tasks = await clickup.tasks.getFilteredTeamTasks("team_id", {
  custom_fields: serializeCustomFieldFilters([
    cf.eq("text_field_id", "foo"), // fuzzy match for text fields
    cf.exact("text_field_id", "foo bar"), // exact match
    cf.gt("number_field_id", 10),
    cf.range("number_field_id", 1, 10),
    cf.any("labels_field_id", ["option_id_1", "option_id_2"]),
    cf.isNotNull("date_field_id"),
  ]),
});
```

Available builders: `eq`, `exact`, `neq`, `notExact`, `lt`, `lte`, `gt`, `gte`,
`range`, `any`, `all`, `notAny`, `notAll`, `isNull` and `isNotNull`. The same
`custom_fields` string is accepted by `getTask` and `getTasks`.

## Pagination

Many endpoints support pagination using `start` and `start_id` parameters:

```typescript
// First page
const firstPage = await clickup.comments.getTaskComments("task_id", {
  start: 0,
});

// Next page
const nextPage = await clickup.comments.getTaskComments("task_id", {
  start: 25,
  start_id: firstPage.comments[24].id,
});
```

## Custom Task IDs

ClickUp supports custom task IDs. Enable them in your requests:

```typescript
const task = await clickup.tasks.getTask("CUSTOM-123", {
  custom_task_ids: true,
  team_id: "your_team_id",
});
```

## Error Handling

The SDK uses a `Response<T>` type that includes error information:

```typescript
const result = await clickup.tasks.getTask("task_id");

if (result.error) {
  console.error("Error:", result.error.message);
  console.error("Status code:", result.error.statusCode);
  console.error("Error name:", result.error.name);
} else {
  console.log("Task:", result.data);
}
```

### Missing API token

If the instance was created without an `apiToken`, API methods (other than
`authorization.getAccessToken`) do not send a request. They return an
unauthorized error instead:

```typescript
const clickup = new ClickUp();

const result = await clickup.tasks.getTask("task_id");

// result.error:
// {
//   message: "API token is required",
//   statusCode: null,
//   name: "unauthorized",
// }
```

## TypeScript Support

The SDK is written in TypeScript and provides full type definitions:

```typescript
import type {
  CreateTaskParams,
  GetTaskResponse,
  ClickUpConfig,
  CommentElement,
  CommentTextElement,
  CommentEmoticonElement,
  CommentTagElement,
  CommentAttachmentElement,
  CommentImageElement,
  AttachmentData,
  ImageData,
  CommentTextAttributes,
  CommentBlockAttributes,
  CustomFieldValueInput,
  CustomFieldFilter,
} from "@kendew-agency/clickup-sdk";
```

Import types from the `/types` export:

```typescript
import type { User, Pagination } from "@kendew-agency/clickup-sdk/types";
```

## Development

```bash
# Install dependencies
pnpm install

# Build the project
pnpm build

# Run tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests with UI
pnpm test:ui

# Run tests with coverage
pnpm test:coverage

# Lint and format
pnpm biome check

# Auto-fix linting and formatting issues
pnpm biome check --write
```

## License

MIT

## Links

- [ClickUp API Documentation](https://developer.clickup.com/docs/)
- [GitHub Repository](https://github.com/Kendew-Agency/clickup-sdk)
- [Issue Tracker](https://github.com/Kendew-Agency/clickup-sdk/issues)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

### Known Issues

- Not all ClickUp API endpoints are implemented yet
- Some response types may not perfectly match ClickUp's documentation due to discrepancies between documented and actual API responses
- If you encounter type mismatches or missing methods, please open an issue with details about the endpoint and expected vs actual behavior
