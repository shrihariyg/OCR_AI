package com.assistant.ocr.ui

import android.content.Context
import android.content.SharedPreferences
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.assistant.ocr.data.OcrRepository
import com.assistant.ocr.data.QuestionCache
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class UiState(
    val detectedText: String = "",
    val answer: String = "",
    val category: String = "",
    val provider: String = "",
    val isLoading: Boolean = false,
    val isStable: Boolean = false,
    val errorMessage: String? = null,
    val historyList: List<QuestionCache> = emptyList(),
    val backendUrl: String = "http://localhost:8000",
    val authToken: String = "ocr-assistant-secret-token-12345",
    val selectedAiProvider: String = "",
    val isAutoScanEnabled: Boolean = true
)

@HiltViewModel
class MainViewModel @Inject constructor(
    @ApplicationContext private val context: Context,
    private val repository: OcrRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow(UiState())
    val uiState: StateFlow<UiState> = _uiState.asStateFlow()

    private val prefs: SharedPreferences = context.getSharedPreferences("ocr_assistant_prefs", Context.MODE_PRIVATE)

    init {
        loadSettings()
        observeHistory()
    }

    private fun loadSettings() {
        val url = prefs.getString("backend_url", "http://localhost:8000") ?: "http://localhost:8000"
        val token = prefs.getString("auth_token", "ocr-assistant-secret-token-12345") ?: "ocr-assistant-secret-token-12345"
        val aiProvider = prefs.getString("selected_ai_provider", "") ?: ""
        val autoScan = prefs.getBoolean("auto_scan_enabled", true)

        _uiState.update {
            it.copy(
                backendUrl = url,
                authToken = token,
                selectedAiProvider = aiProvider,
                isAutoScanEnabled = autoScan
            )
        }
    }

    private fun observeHistory() {
        viewModelScope.launch {
            repository.cachedQuestions.collect { list ->
                _uiState.update { it.copy(historyList = list) }
            }
        }
    }

    fun setBackendUrl(url: String) {
        prefs.edit().putString("backend_url", url.trim()).apply()
        _uiState.update { it.copy(backendUrl = url.trim()) }
    }

    fun setAuthToken(token: String) {
        prefs.edit().putString("auth_token", token.trim()).apply()
        _uiState.update { it.copy(authToken = token.trim()) }
    }

    fun setSelectedAiProvider(provider: String) {
        prefs.edit().putString("selected_ai_provider", provider).apply()
        _uiState.update { it.copy(selectedAiProvider = provider) }
    }

    fun setAutoScanEnabled(enabled: Boolean) {
        prefs.edit().putBoolean("auto_scan_enabled", enabled).apply()
        _uiState.update { it.copy(isAutoScanEnabled = enabled) }
    }

    fun updateStability(stable: Boolean) {
        _uiState.update { it.copy(isStable = stable) }
    }

    fun handleTextDetected(text: String) {
        val cleanText = text.trim()
        if (cleanText == _uiState.value.detectedText) return
        
        _uiState.update { it.copy(detectedText = cleanText) }

        // Trigger automatic scan resolution if camera is stable and autoscan is toggled
        if (_uiState.value.isAutoScanEnabled && cleanText.length > 15 && !_uiState.value.isLoading) {
            solveQuestion(cleanText)
        }
    }

    fun solveQuestion(text: String) {
        if (text.isBlank()) return
        
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            
            repository.getAnswer(
                question = text,
                provider = _uiState.value.selectedAiProvider,
                options = null,
                contextText = null
            ).onSuccess { response ->
                _uiState.update {
                    it.copy(
                        answer = response.answer,
                        category = response.category,
                        provider = response.provider,
                        isLoading = false
                    )
                }
            }.onFailure { error ->
                _uiState.update {
                    it.copy(
                        errorMessage = "Error solving: ${error.localizedMessage}. Please check backend connection.",
                        isLoading = false
                    )
                }
            }
        }
    }

    fun clearHistory() {
        viewModelScope.launch {
            repository.clearHistory()
        }
    }
}
