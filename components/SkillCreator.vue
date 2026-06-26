
<script setup>
import { ref, computed } from 'vue';

const skill = ref({
  name: '',
  description: '',
  task: '',
  input: '',
  output: '',
  never: ""
});

const currentSkill = ref(null);
const isFixing = ref(false);
const showAiBanner = ref(false);
const fieldErrors = ref({});

const toast = useToast();

// ─── Validation ────────────────────────────────────────────────────────────────
const isEmpty = (val) => !val || val.trim().length === 0;
const isTooShort = (val, min = 10) => val && val.trim().length < min;
const isTooVague = (val) => {
  const vague = ['help', 'do your best', 'be creative', 'assist', 'support'];
  return vague.some((w) => val?.toLowerCase().includes(w));
};

// Output is "too simple" if it has content but lacks real markdown structure or is under 100 chars
const isTooSimple = (val) => {
  if (!val || val.trim().length === 0) return false; // blank is handled by isEmpty
  const trimmed = val.trim();
  if (trimmed.length < 100) return true;
  // Check if it has any real markdown structure (headers, bullets, code blocks)
  const hasMarkdown = /^#{1,6}\s|^-\s|^\d+\.\s|```|\*\*/m.test(trimmed);
  return !hasMarkdown;
};

function validateFields() {
  const errors = {};
  if (isEmpty(skill.value.name)) errors.name = 'Skill name is required.';
  if (isEmpty(skill.value.description) || isTooShort(skill.value.description))
    errors.description = 'Description is too short or empty.';
  if (isEmpty(skill.value.task) || isTooVague(skill.value.task))
    errors.task = 'Task is empty or too vague. AI will improve it.';
  if (isEmpty(skill.value.input))
    errors.input = 'Input is empty. AI will generate sensible defaults.';
  if (isEmpty(skill.value.output) || isTooShort(skill.value.output))
    errors.output = 'Output format is too short or empty.';
  if (isEmpty(skill.value.never))
    errors.never = 'Never Do is empty. AI will add guard-rails.';
  return errors;
}

// ─── AI Auto-Fix ───────────────────────────────────────────────────────────────
async function aiFixFields({ elaborateOutput = false } = {}) {
  isFixing.value = true;
  try {
    const result = await $fetch('/api/fix-skill', {
      method: 'POST',
      body: {
        name: skill.value.name,
        description: skill.value.description,
        task: skill.value.task,
        input: skill.value.input,
        output: skill.value.output,
        never: skill.value.never,
        elaborateOutput, // tell the AI to always expand Output Format
      },
    });

    if (result.success && result.fixed) {
      const f = result.fixed;
      // Always overwrite weak/empty fields
      if (isEmpty(skill.value.name) || isTooShort(skill.value.name, 3)) skill.value.name = f.name;
      if (isEmpty(skill.value.description) || isTooShort(skill.value.description)) skill.value.description = f.description;
      if (isEmpty(skill.value.task) || isTooVague(skill.value.task)) skill.value.task = f.task;
      if (isEmpty(skill.value.input)) skill.value.input = f.input;
      // Always apply AI's Output Format — even when already filled, AI elaborates it
      skill.value.output = f.output;
      if (isEmpty(skill.value.never)) skill.value.never = f.never;

      fieldErrors.value = {};
      showAiBanner.value = true;
      return true;
    } else {
      toast.add({ title: 'AI fix failed. Please fill in fields manually.', color: 'error' });
      return false;
    }
  } catch (err) {
    toast.add({ title: 'Could not reach AI service. Check your API key.', color: 'error' });
    return false;
  } finally {
    isFixing.value = false;
  }
}

// ─── Generate ──────────────────────────────────────────────────────────────────
const skillPreview = computed(() => {
  if (!skill.value.name) return null;
  return `# SKILL.md — ${skill.value.name}\n\n**Description:** ${skill.value.description}\n\n**Task:**\n${skill.value.task}\n\n**Input:**\n${skill.value.input}\n\n**Output Format:**\n${skill.value.output}\n\n**Never:**\n${skill.value.never}`;
});

async function generateSkill() {
  const errors = validateFields();
  const hasErrors = Object.keys(errors).length > 0;
  const outputNeedsElaboration = isTooSimple(skill.value.output);

  if (hasErrors) {
    // Fields are blank or invalid — fix everything
    fieldErrors.value = errors;
    toast.add({
      title: '⚠️ Incomplete fields detected',
      description: 'AI is auto-fixing your skill now...',
      color: 'warning',
    });
    const fixed = await aiFixFields({ elaborateOutput: true });
    if (!fixed) return;
  } else if (outputNeedsElaboration) {
    // All fields filled but Output Format is too simple — elaborate it
    fieldErrors.value = { output: 'Output format looks too simple. AI will elaborate it for you.' };
    toast.add({
      title: '✨ Output Format needs more detail',
      description: 'AI is elaborating your Output Format now...',
      color: 'info',
    });
    const fixed = await aiFixFields({ elaborateOutput: true });
    if (!fixed) return;
    fieldErrors.value = {};
  } else {
    fieldErrors.value = {};
  }

  currentSkill.value = skillPreview.value;
  toast.add({ title: '✅ SKILL.md generated successfully!', color: 'success' });
}

// ─── Download ──────────────────────────────────────────────────────────────────
const downloadSkill = () => {
  if (!currentSkill.value) return;

  const blob = new Blob([currentSkill.value], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${skill.value.name || 'SKILL'}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  toast.add({ title: 'Downloading SKILL.md...', color: 'success' });
};
</script>


<template>
  <div class="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 py-12 px-4">
    <div class="max-w-5xl mx-auto bg-white rounded-2xl shadow-2xl p-10">
      <!-- Header -->
      <header class="text-center mb-10">
        <h1 class="text-4xl font-bold text-gray-800 mb-3">🤖 Skill.md Creator &amp; Tester</h1>
        <p class="text-lg text-gray-600">Create custom AI agent skills for Claude Code, Cursor, and more</p>
      </header>

      <!-- Main Content -->
      <div class="space-y-8">
        <!-- Editor Section -->
        <div class="bg-gray-100 p-8 rounded-xl">
          <h2 class="text-2xl font-semibold text-gray-800 mb-6">1. Create Your Skill</h2>

          <div class="space-y-5">
            <!-- Skill Name -->
            <div class="form-group">
              <label for="skillName" class="block text-gray-700 font-semibold mb-2">Skill Name:</label>
              <input
                type="text"
                id="skillName"
                v-model="skill.name"
                placeholder="e.g., code-reviewer"
                :class="['w-full px-4 py-3 border-2 text-gray-500 rounded-lg focus:outline-none focus:border-indigo-500 transition', fieldErrors.name ? 'border-red-400' : 'border-gray-300']"
              />
              <p v-if="fieldErrors.name" class="text-red-500 text-sm mt-1">{{ fieldErrors.name }}</p>
            </div>

            <!-- Description -->
            <div class="form-group">
              <label for="skillDescription" class="block text-gray-700 font-semibold mb-2">Description:</label>
              <input
                type="text"
                id="skillDescription"
                v-model="skill.description"
                placeholder="When should this skill be used?"
                :class="['w-full px-4 py-3 border-2 text-gray-500 rounded-lg focus:outline-none focus:border-indigo-500 transition', fieldErrors.description ? 'border-red-400' : 'border-gray-300']"
              />
              <p v-if="fieldErrors.description" class="text-red-500 text-sm mt-1">{{ fieldErrors.description }}</p>
            </div>

            <!-- Task -->
            <div class="form-group">
              <label for="skillTask" class="block text-gray-700 font-semibold mb-2">Task:</label>
              <textarea
                id="skillTask"
                v-model="skill.task"
                placeholder="Review code changes for quality, security, and best practices"
                rows="4"
                :class="['w-full px-4 py-3 border-2 text-gray-500 rounded-lg focus:outline-none focus:border-indigo-500 transition resize-vertical', fieldErrors.task ? 'border-red-400' : 'border-gray-300']"
              ></textarea>
              <p v-if="fieldErrors.task" class="text-red-500 text-sm mt-1">{{ fieldErrors.task }}</p>
            </div>

            <!-- Input -->
            <div class="form-group">
              <label for="skillInput" class="block text-gray-700 font-semibold mb-2">Input:</label>
              <textarea
                id="skillInput"
                v-model="skill.input"
                placeholder="- Code file paths&#10;- Optional: focus areas"
                rows="3"
                :class="['w-full px-4 py-3 border-2 text-gray-500 rounded-lg focus:outline-none focus:border-indigo-500 transition resize-vertical', fieldErrors.input ? 'border-red-400' : 'border-gray-300']"
              ></textarea>
              <p v-if="fieldErrors.input" class="text-red-500 text-sm mt-1">{{ fieldErrors.input }}</p>
            </div>

            <!-- Output Format -->
            <div class="form-group">
              <label for="skillOutput" class="block text-gray-700 font-semibold mb-2">Output Format:</label>
              <textarea
                id="skillOutput"
                v-model="skill.output"
                placeholder="## Review Results&#10;✅ Passed: ...&#10;⚠️ Issues: ...&#10;📝 Recommendations: ..."
                rows="5"
                :class="['w-full px-4 py-3 border-2 text-gray-500 rounded-lg focus:outline-none focus:border-indigo-500 transition resize-vertical', fieldErrors.output ? 'border-red-400' : 'border-gray-300']"
              ></textarea>
              <p v-if="fieldErrors.output" class="text-red-500 text-sm mt-1">{{ fieldErrors.output }}</p>
            </div>

            <!-- Never Do -->
            <div class="form-group">
              <label for="skillNever" class="block text-gray-700 font-semibold mb-2">Never Do:</label>
              <textarea
                id="skillNever"
                v-model="skill.never"
                placeholder="- Don't review without file paths&#10;- Don't ignore security issues"
                rows="3"
                :class="['w-full px-4 py-3 border-2 text-gray-500 rounded-lg focus:outline-none focus:border-indigo-500 transition resize-vertical', fieldErrors.never ? 'border-red-400' : 'border-gray-300']"
              ></textarea>
              <p v-if="fieldErrors.never" class="text-red-500 text-sm mt-1">{{ fieldErrors.never }}</p>
            </div>

            <!-- AI Fix Banner -->
            <transition name="fade">
              <div v-if="showAiBanner" class="ai-banner">
                <div class="ai-banner-icon">✨</div>
                <div>
                  <p class="ai-banner-title">AI Auto-Fix Applied</p>
                  <p class="ai-banner-sub">Missing or weak fields were improved by AI. Review the changes below.</p>
                </div>
                <button class="ai-banner-dismiss" @click="showAiBanner = false">✕</button>
              </div>
            </transition>

            <!-- Generate Button -->
            <button
              id="generateBtn"
              @click="generateSkill"
              :disabled="isFixing"
              class="generate-btn w-full font-semibold py-4 px-6 rounded-lg transition duration-200 relative overflow-hidden"
            >
              <span v-if="isFixing" class="flex items-center justify-center gap-2">
                <span class="spinner"></span>
                AI is fixing your skill...
              </span>
              <span v-else>✨ Generate SKILL.md</span>
            </button>
          </div>
        </div>

        <!-- Preview Section -->
        <div class="bg-gray-100 p-8 rounded-xl">
          <h2 class="text-2xl font-semibold text-gray-800 mb-6">2. Preview Your SKILL.md</h2>

          <pre class="bg-gray-900 text-gray-100 p-6 rounded-lg overflow-x-auto font-mono min-h-[200px]">{{ skillPreview || '-- SKILL.md will appear here --' }}</pre>

          <button
            id="downloadBtn"
            @click="downloadSkill"
            :disabled="!currentSkill"
            :class="{
              'bg-green-500 hover:bg-green-600': currentSkill,
              'bg-gray-300 cursor-not-allowed': !currentSkill
            }"
            class="w-full text-white font-semibold py-4 px-6 rounded-lg transition duration-200 mt-4"
          >
            Download SKILL.md
          </button>
        </div>

        <!-- Usage Section -->
        <div class="bg-gray-100 p-8 rounded-xl">
          <h2 class="text-2xl font-semibold text-gray-800 mb-6">🚀 How to Use</h2>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mt-5">
            <div class="step bg-white p-6 rounded-lg text-center border-2 border-indigo-500">
              <span class="inline-block bg-indigo-500 text-white w-10 h-10 rounded-full text-center leading-10 font-bold text-lg mb-3">1</span>
              <p class="text-gray-700">Download SKILL.md</p>
            </div>

            <div class="step bg-white p-6 rounded-lg text-center border-2 border-indigo-500">
              <span class="inline-block bg-indigo-500 text-white w-10 h-10 rounded-full text-center leading-10 font-bold text-lg mb-3">2</span>
              <p class="text-gray-700">Create: <code class="bg-gray-200 text-xs px-1 py-1 rounded">~/.claude/skills/your-name/</code></p>
            </div>

            <div class="step bg-white p-6 rounded-lg text-center border-2 border-indigo-500">
              <span class="inline-block bg-indigo-500 text-white w-10 h-10 rounded-full text-center leading-10 font-bold text-lg mb-3">3</span>
              <p class="text-gray-700">Paste SKILL.md</p>
            </div>

            <div class="step bg-white p-6 rounded-lg text-center border-2 border-indigo-500">
              <span class="inline-block bg-indigo-500 text-white w-10 h-10 rounded-full text-center leading-10 font-bold text-lg mb-3">4</span>
              <p class="text-gray-700">Use: <code class="bg-gray-200 text-xs px-2 py-1 rounded">/invoke skill-name</code></p>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <footer class="mt-10 text-center">
        <p class="text-gray-600">Built with ❤️ for AI developers</p>
      </footer>
    </div>
  </div>
</template>
