package health.kavin.app

import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Analytics
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.DirectionsWalk
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FitnessCenter
import androidx.compose.material.icons.filled.LocalDining
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MonitorHeart
import androidx.compose.material.icons.filled.Nightlight
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.OxygenSaturationRecord
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val Ink = Color(0xFF080B0B)
private val Surface = Color(0xFF121716)
private val Raised = Color(0xFF181E1B)
private val Line = Color(0xFF28302B)
private val TextMain = Color(0xFFEAF0EB)
private val TextMuted = Color(0xFF8A9790)
private val Green = Color(0xFFB9F77C)
private val Mint = Color(0xFF80E5C0)
private val Amber = Color(0xFFE2B772)

private data class NavItem(val label: String, val icon: ImageVector)
private val navigation = listOf(
    NavItem("Today", Icons.Default.Analytics),
    NavItem("Food", Icons.Default.LocalDining),
    NavItem("Move", Icons.Default.FitnessCenter),
    NavItem("Coach", Icons.AutoMirrored.Filled.Chat),
    NavItem("More", Icons.Default.Favorite),
)

private data class HcMetric(val name: String, val permission: String, val type: String)
private val healthMetrics = listOf(
    HcMetric("Steps", HealthPermission.getReadPermission(StepsRecord::class), "StepsRecord"),
    HcMetric("Distance", HealthPermission.getReadPermission(DistanceRecord::class), "DistanceRecord"),
    HcMetric("Active calories", HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class), "ActiveCaloriesBurnedRecord"),
    HcMetric("Total calories", HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class), "TotalCaloriesBurnedRecord"),
    HcMetric("Heart rate", HealthPermission.getReadPermission(HeartRateRecord::class), "HeartRateRecord"),
    HcMetric("Resting heart rate", HealthPermission.getReadPermission(RestingHeartRateRecord::class), "RestingHeartRateRecord"),
    HcMetric("Sleep sessions", HealthPermission.getReadPermission(SleepSessionRecord::class), "SleepSessionRecord"),
    HcMetric("Exercise sessions", HealthPermission.getReadPermission(ExerciseSessionRecord::class), "ExerciseSessionRecord"),
    HcMetric("Oxygen saturation", HealthPermission.getReadPermission(OxygenSaturationRecord::class), "OxygenSaturationRecord"),
    HcMetric("Weight", HealthPermission.getReadPermission(WeightRecord::class), "WeightRecord"),
)

private data class HealthDiagnostic(
    val available: Boolean = false,
    val granted: Set<String> = emptySet(),
    val counts: Map<String, Int> = emptyMap(),
    val origins: Map<String, Set<String>> = emptyMap(),
    val error: String? = null,
    val lastSync: String? = null,
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            "kavin-health-connect-check",
            ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<HealthConnectWorker>(6, TimeUnit.HOURS).build(),
        )
        setContent { KavinHealthApp() }
    }
}

class HealthConnectWorker(appContext: Context, params: WorkerParameters) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val status = HealthConnectClient.getSdkStatus(applicationContext)
        if (status != HealthConnectClient.SDK_AVAILABLE) return Result.success()
        return try {
            val client = HealthConnectClient.getOrCreate(applicationContext)
            val granted = client.permissionController.getGrantedPermissions()
            if (granted.isEmpty()) Result.success() else Result.success()
        } catch (_: Exception) {
            Result.retry()
        }
    }
}

private val appColors = darkColorScheme(
    primary = Green,
    onPrimary = Color(0xFF10150E),
    secondary = Mint,
    background = Ink,
    surface = Surface,
    onSurface = TextMain,
    onBackground = TextMain,
    outline = Line,
)

@Composable
private fun KavinHealthApp() {
    MaterialTheme(colorScheme = appColors) {
        var selected by rememberSaveable { mutableIntStateOf(0) }
        var showDiagnostics by rememberSaveable { mutableStateOf(false) }
        var steps by rememberSaveable { mutableIntStateOf(0) }
        var water by rememberSaveable { mutableIntStateOf(0) }
        var calories by rememberSaveable { mutableIntStateOf(0) }
        var foodEntries by rememberSaveable { mutableIntStateOf(0) }
        var workouts by rememberSaveable { mutableIntStateOf(0) }
        val context = LocalContext.current
        val prefs = remember { context.getSharedPreferences("kavin-health-local", Context.MODE_PRIVATE) }
        LaunchedEffect(Unit) {
            steps = prefs.getInt("steps", 0)
            water = prefs.getInt("water", 0)
            calories = prefs.getInt("calories", 0)
            foodEntries = prefs.getInt("food_entries", 0)
            workouts = prefs.getInt("workouts", 0)
        }
        fun save(key: String, value: Int) {
            prefs.edit().putInt(key, value).apply()
        }
        val today = LocalDate.now().format(DateTimeFormatter.ofPattern("EEEE, d MMMM"))
        Scaffold(
            containerColor = Ink,
            contentWindowInsets = WindowInsets.navigationBars,
            bottomBar = {
                NavigationBar(containerColor = Color(0xFF0D1110), contentColor = TextMuted) {
                    navigation.forEachIndexed { index, item ->
                        NavigationBarItem(
                            selected = selected == index,
                            onClick = { if (index == 4) showDiagnostics = true else selected = index },
                            icon = { Icon(item.icon, contentDescription = item.label) },
                            label = { Text(item.label, fontSize = 10.sp) },
                            colors = androidx.compose.material3.NavigationBarItemDefaults.colors(
                                selectedIconColor = Green,
                                selectedTextColor = Green,
                                indicatorColor = Color(0xFF1B241B),
                                unselectedIconColor = TextMuted,
                                unselectedTextColor = TextMuted,
                            ),
                        )
                    }
                }
            },
        ) { padding ->
            Column(Modifier.fillMaxSize().padding(padding).background(Ink)) {
                AppHeader(today, onSettings = { showDiagnostics = true })
                when (selected) {
                    0 -> DashboardScreen(steps, water, calories, onWater = { ml -> water += ml; save("water", water) }, onOpenDiagnostics = { showDiagnostics = true }, onTab = { selected = it })
                    1 -> FoodScreen(foodEntries, onLog = { foodEntries += 1; save("food_entries", foodEntries) })
                    2 -> WorkoutScreen(workouts, onComplete = { workouts += 1; save("workouts", workouts) })
                    3 -> CoachScreen(steps, water, calories, foodEntries, workouts)
                }
            }
        }
        if (showDiagnostics) DiagnosticsDialog(onDismiss = { showDiagnostics = false })
    }
}

@Composable
private fun AppHeader(date: String, onSettings: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(start = 20.dp, end = 16.dp, top = 12.dp, bottom = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(34.dp).clip(RoundedCornerShape(11.dp)).background(Green), contentAlignment = Alignment.Center) {
                Icon(Icons.Default.MonitorHeart, contentDescription = null, tint = Color(0xFF0A1209), modifier = Modifier.size(19.dp))
            }
            Spacer(Modifier.width(10.dp))
            Column {
                Text("Kavin Health", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = TextMain)
                Text("PERSONAL HEALTH OS", fontSize = 8.sp, letterSpacing = 1.5.sp, color = TextMuted)
            }
        }
        IconButton(onClick = onSettings) { Icon(Icons.Default.Sync, "Health Connect diagnostics", tint = TextMuted, modifier = Modifier.size(19.dp)) }
    }
    Text(date, Modifier.padding(start = 20.dp, bottom = 4.dp), fontSize = 10.sp, color = TextMuted)
}

@Composable
private fun DashboardScreen(
    steps: Int,
    water: Int,
    calories: Int,
    onWater: (Int) -> Unit,
    onOpenDiagnostics: () -> Unit,
    onTab: (Int) -> Unit,
) {
    LazyColumn(contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 22.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Column {
                Text("Your health, in context", fontSize = 9.sp, letterSpacing = 1.5.sp, color = Mint, fontWeight = FontWeight.Medium)
                Spacer(Modifier.height(5.dp))
                Text("A little more you,\nevery day.", fontSize = 30.sp, lineHeight = 34.sp, letterSpacing = (-1.2).sp, fontWeight = FontWeight.Medium, color = TextMain)
                Spacer(Modifier.height(7.dp))
                Text("Your private space for the things that help you feel well.", fontSize = 11.sp, color = TextMuted)
            }
        }
        item {
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color(0xFF201D14)).padding(11.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("DEMO", fontSize = 9.sp, color = Amber, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                Spacer(Modifier.width(8.dp))
                Text("Sample data only · no wearable connected", fontSize = 9.sp, color = Color(0xFFD1BE95))
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                MetricTile("Steps", steps.toString(), "personal log", Icons.Default.DirectionsWalk, Modifier.weight(1f))
                MetricTile("Active kcal", calories.toString(), "manual estimate", Icons.Default.Favorite, Modifier.weight(1f))
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                MetricTile("Sleep", "—", "not logged today", Icons.Default.Nightlight, Modifier.weight(1f))
                MetricTile("Water", "$water ml", "personal target", Icons.Default.WaterDrop, Modifier.weight(1f))
            }
        }
        item {
            Card(colors = CardDefaults.cardColors(containerColor = Surface), shape = RoundedCornerShape(15.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(15.dp)) {
                    Text("DAILY READINESS", fontSize = 9.sp, letterSpacing = 1.2.sp, color = Mint, fontWeight = FontWeight.Medium)
                    Spacer(Modifier.height(8.dp))
                    Text("More data needed", fontSize = 17.sp, color = TextMain, fontWeight = FontWeight.Medium)
                    Spacer(Modifier.height(4.dp))
                    Text("No score until enough real sleep, activity, hydration or heart-rate data is available.", fontSize = 10.sp, color = TextMuted, lineHeight = 15.sp)
                    Spacer(Modifier.height(11.dp))
                    Text("Transparent personal signal · not a medical measurement", fontSize = 9.sp, color = TextMuted)
                }
            }
        }
        item {
            Card(colors = CardDefaults.cardColors(containerColor = Surface), shape = RoundedCornerShape(15.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(15.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.weight(1f)) {
                            Text("Your day, your way", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = TextMain)
                            Text("Quick actions stay on this device", fontSize = 9.sp, color = TextMuted)
                        }
                        Icon(Icons.Default.ChevronRight, null, tint = TextMuted)
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        QuickAction("Log food", Icons.Default.LocalDining, { onTab(1) }, Modifier.weight(1f))
                        QuickAction("Move", Icons.Default.FitnessCenter, { onTab(2) }, Modifier.weight(1f))
                    }
                    Spacer(Modifier.height(7.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        QuickAction("+ 250 ml water", Icons.Default.WaterDrop, { onWater(250) }, Modifier.weight(1f))
                        QuickAction("Connect data", Icons.Default.Sync, onOpenDiagnostics, Modifier.weight(1f))
                    }
                }
            }
        }
        item {
            Card(colors = CardDefaults.cardColors(containerColor = Surface), shape = RoundedCornerShape(15.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(15.dp)) {
                    Text("DATA & PRIVACY", fontSize = 9.sp, letterSpacing = 1.2.sp, color = Mint, fontWeight = FontWeight.Medium)
                    Spacer(Modifier.height(7.dp))
                    Text("This build saves your manual entries on this phone. It has no login or cloud sync configured.", fontSize = 10.sp, lineHeight = 15.sp, color = TextMuted)
                    Spacer(Modifier.height(8.dp))
                    Text("Health Connect is permission-based. Nothing is connected until the diagnostics confirm records.", fontSize = 10.sp, lineHeight = 15.sp, color = TextMuted)
                }
            }
        }
    }
}

@Composable
private fun MetricTile(title: String, value: String, foot: String, icon: ImageVector, modifier: Modifier = Modifier) {
    Card(modifier = modifier, colors = CardDefaults.cardColors(containerColor = Surface), shape = RoundedCornerShape(13.dp)) {
        Column(Modifier.fillMaxWidth().padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                Text(title, fontSize = 10.sp, color = TextMuted)
                Icon(icon, null, tint = Mint, modifier = Modifier.size(15.dp))
            }
            Spacer(Modifier.height(12.dp))
            Text(value, fontSize = 23.sp, color = TextMain, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.6).sp)
            Spacer(Modifier.height(4.dp))
            Text(foot, fontSize = 8.sp, color = TextMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun QuickAction(label: String, icon: ImageVector, onClick: () -> Unit, modifier: Modifier = Modifier) {
    OutlinedButton(
        modifier = modifier.height(39.dp),
        onClick = onClick,
        shape = RoundedCornerShape(10.dp),
        contentPadding = PaddingValues(horizontal = 9.dp),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = TextMain),
    ) {
        Icon(icon, null, modifier = Modifier.size(14.dp), tint = Green)
        Spacer(Modifier.width(6.dp))
        Text(label, fontSize = 9.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun FoodScreen(entries: Int, onLog: () -> Unit) {
    var selected by rememberSaveable { mutableStateOf("Breakfast") }
    var query by rememberSaveable { mutableStateOf("") }
    val foods = listOf(
        Triple("Idli", "58 kcal · 1.8 g protein", "idli"),
        Triple("Plain dosa", "168 kcal · 4 g protein", "dosa"),
        Triple("Sambar", "118 kcal · 5.8 g protein", "sambar"),
        Triple("Curd rice", "298 kcal · 8.5 g protein", "curd rice"),
        Triple("Chapati", "112 kcal · 3.4 g protein", "chapati"),
        Triple("Banana", "105 kcal · 1.3 g protein", "banana"),
        Triple("Boiled egg", "78 kcal · 6.3 g protein", "egg"),
        Triple("Home-style chicken curry", "286 kcal · 27 g protein", "chicken"),
    ).filter { it.first.contains(query, true) }
    Column(Modifier.fillMaxSize()) {
        Text("NOURISHMENT", Modifier.padding(start = 20.dp, top = 12.dp), fontSize = 9.sp, letterSpacing = 1.4.sp, color = Mint)
        Text("Food, without the\nguesswork.", Modifier.padding(start = 20.dp, top = 5.dp), fontSize = 27.sp, lineHeight = 31.sp, color = TextMain, fontWeight = FontWeight.Medium)
        Text("$entries items logged · home recipes vary", Modifier.padding(start = 20.dp, top = 5.dp, bottom = 12.dp), fontSize = 10.sp, color = TextMuted)
        Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("Breakfast","Lunch","Dinner","Snack").forEach { meal ->
                val active=meal==selected
                Surface(onClick={selected=meal},shape=RoundedCornerShape(20.dp),color=if(active)Color(0xFF202B1E) else Surface) {
                    Text(meal,Modifier.padding(horizontal=10.dp,vertical=8.dp),fontSize=9.sp,color=if(active)Green else TextMuted)
                }
            }
        }
        OutlinedTextField(value=query,onValueChange={query=it},modifier=Modifier.fillMaxWidth().padding(horizontal=16.dp, vertical=11.dp),label={Text("Search local food catalog",fontSize=11.sp)},singleLine=true,shape=RoundedCornerShape(12.dp))
        LazyColumn(contentPadding=PaddingValues(horizontal=16.dp, vertical=4.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
            items(foods.size){idx->
                val food=foods[idx]
                Card(colors=CardDefaults.cardColors(containerColor=Surface),shape=RoundedCornerShape(12.dp),modifier=Modifier.fillMaxWidth().clickable{onLog()}) {
                    Row(Modifier.padding(horizontal=13.dp,vertical=12.dp),verticalAlignment=Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)){Text(food.first,fontSize=11.sp,color=TextMain,fontWeight=FontWeight.Medium);Text(food.second,fontSize=9.sp,color=TextMuted,modifier=Modifier.padding(top=4.dp));Text("Reference estimate",fontSize=8.sp,color=TextMuted,modifier=Modifier.padding(top=3.dp))}
                        IconButton(onClick=onLog){Icon(Icons.Default.Add,"Log ${food.first}",tint=Green)}
                    }
                }
            }
            item{Text("Nutrition values are estimates. Check your recipe or package label when accuracy matters.",Modifier.padding(vertical=12.dp),fontSize=9.sp,color=TextMuted,lineHeight=14.sp)}
        }
    }
}

@Composable
private fun WorkoutScreen(workouts: Int, onComplete: () -> Unit) {
    var started by rememberSaveable { mutableStateOf(false) }
    var checked by rememberSaveable { mutableIntStateOf(0) }
    val exercises=listOf("Bodyweight squat · 2 × 8–10","Incline push-up · 2 × 6–10","Glute bridge · 2 × 10","Dead bug · 2 × 8 each side","Brisk walk · 10 min")
    LazyColumn(contentPadding=PaddingValues(horizontal=16.dp,vertical=12.dp),verticalArrangement=Arrangement.spacedBy(11.dp)) {
        item{Text("MOVE WITH PURPOSE",fontSize=9.sp,letterSpacing=1.4.sp,color=Mint);Text("A session that\nmeets you here.",Modifier.padding(top=5.dp),fontSize=27.sp,lineHeight=31.sp,color=TextMain,fontWeight=FontWeight.Medium);Text("$workouts sessions logged on this device",Modifier.padding(top=5.dp),fontSize=10.sp,color=TextMuted)}
        item{Card(colors=CardDefaults.cardColors(containerColor=Surface),shape=RoundedCornerShape(15.dp),modifier=Modifier.fillMaxWidth()){Column(Modifier.padding(15.dp)){Text("FULL-BODY FOUNDATIONS",fontSize=9.sp,letterSpacing=1.2.sp,color=Mint);Text("Strength + a little movement",Modifier.padding(top=8.dp),fontSize=18.sp,color=TextMain,fontWeight=FontWeight.Medium);Text("About 25 minutes · bodyweight · beginner-friendly",Modifier.padding(top=5.dp),fontSize=9.sp,color=TextMuted);Spacer(Modifier.height(12.dp));Button(onClick={started=!started},colors=ButtonDefaults.buttonColors(containerColor=Green,contentColor=Color(0xFF10150E)),shape=RoundedCornerShape(10.dp)){Text(if(started)"Pause session" else "Start session",fontSize=10.sp)}}}}
        item{Text("YOUR MOVEMENTS",Modifier.padding(start=2.dp),fontSize=9.sp,letterSpacing=1.2.sp,color=TextMuted)}
        items(exercises.size){i->val done=checked and (1 shl i)!=0;Card(colors=CardDefaults.cardColors(containerColor=Surface),shape=RoundedCornerShape(11.dp),modifier=Modifier.fillMaxWidth().clickable{checked=checked xor (1 shl i)}){Row(Modifier.padding(12.dp),verticalAlignment=Alignment.CenterVertically){Box(Modifier.size(25.dp).clip(CircleShape).background(if(done)Green else Raised),contentAlignment=Alignment.Center){if(done)Icon(Icons.Default.Check,null,tint=Ink,modifier=Modifier.size(15.dp)) else Text("${i+1}",fontSize=9.sp,color=TextMuted)};Text(exercises[i],Modifier.padding(start=9.dp).weight(1f),fontSize=10.sp,color=TextMain);Icon(Icons.Default.ChevronRight,null,tint=TextMuted,modifier=Modifier.size(16.dp))}}}
        item{Text("Use a comfortable range and stop for pain, dizziness or unusual breathlessness. Estimated calorie burn is not a measurement.",Modifier.padding(vertical=7.dp),fontSize=9.sp,color=TextMuted,lineHeight=14.sp)}
        if(started)item{Button(onClick={started=false;onComplete()},modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=Green,contentColor=Ink)){Text("Complete workout",fontSize=11.sp)}}
    }
}

@Composable
private fun CoachScreen(steps: Int, water: Int, calories: Int, food: Int, workouts: Int) {
    var question by rememberSaveable { mutableStateOf("") }
    var reply by rememberSaveable { mutableStateOf("I use the information you have logged on this phone. I don’t diagnose or fill gaps with guesses.") }
    val scope= rememberCoroutineScope()
    LazyColumn(contentPadding=PaddingValues(horizontal=16.dp,vertical=12.dp),verticalArrangement=Arrangement.spacedBy(11.dp)) {
        item{Text("A QUIETER KIND OF COACHING",fontSize=9.sp,letterSpacing=1.4.sp,color=Mint);Text("Here with\nhealthy context.",Modifier.padding(top=5.dp),fontSize=27.sp,lineHeight=31.sp,color=TextMain,fontWeight=FontWeight.Medium);Text("Local, rules-based answers · no AI service configured",Modifier.padding(top=5.dp),fontSize=10.sp,color=TextMuted)}
        item{Card(colors=CardDefaults.cardColors(containerColor=Surface),shape=RoundedCornerShape(15.dp),modifier=Modifier.fillMaxWidth()){Column(Modifier.padding(14.dp)){Text("YOUR COACH",fontSize=9.sp,letterSpacing=1.2.sp,color=Mint);Text(reply,Modifier.padding(top=9.dp),fontSize=11.sp,color=TextMain,lineHeight=17.sp)}}}
        item{OutlinedTextField(value=question,onValueChange={question=it},modifier=Modifier.fillMaxWidth(),label={Text("Ask about your own logs",fontSize=11.sp)},shape=RoundedCornerShape(12.dp),maxLines=3)}
        item{Button(onClick={scope.launch{reply=localCoachReply(question,steps,water,calories,food,workouts)}},modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=Green,contentColor=Ink),shape=RoundedCornerShape(10.dp)){Text("Ask your coach",fontSize=10.sp)}}
        item{Text("TRY ASKING",fontSize=9.sp,letterSpacing=1.2.sp,color=TextMuted)}
        listOf("How active have I been?","What should I focus on today?","Suggest an easy workout").forEach{prompt->item{Surface(onClick={question=prompt;scope.launch{reply=localCoachReply(prompt,steps,water,calories,food,workouts)}},shape=RoundedCornerShape(10.dp),color=Surface){Row(Modifier.fillMaxWidth().padding(12.dp),verticalAlignment=Alignment.CenterVertically){Text(prompt,Modifier.weight(1f),fontSize=10.sp,color=TextMain);Icon(Icons.Default.ChevronRight,null,tint=TextMuted)}}}}
        item{Text("General wellness only · not medical advice · no external data sharing.",Modifier.padding(top=4.dp),fontSize=9.sp,color=TextMuted)}
    }
}

private fun localCoachReply(question: String, steps: Int, water: Int, calories: Int, food: Int, workouts: Int): String {
    val q=question.lowercase()
    return when {
        q.contains("active")||q.contains("step")->if(steps==0)"No step count is logged yet, so I can’t describe your activity. The demo does not contain real wearable readings." else "You have manually logged $steps steps. No watch sync is confirmed. Your activity record comes from a personal log."
        q.contains("food")||q.contains("eat")||q.contains("nutrition")->if(food==0)"There are no food entries yet. Log a meal before I compare your nutrition." else "You have $food food entries on this phone and have logged $calories kcal. These are estimates from your local food choices."
        q.contains("workout")||q.contains("exercise")->"You have $workouts workout sessions logged on this phone. Start with a comfortable bodyweight session and stop if anything feels painful."
        q.contains("water")||q.contains("drink")->"You have logged $water ml of water today. Your target is personal; this app does not impose a universal hydration prescription."
        q.contains("sleep")->"No sleep session is currently logged. I can’t infer your sleep from an empty record."
        q.contains("diagnos")||q.contains("medicin")||q.contains("dose")->"I can’t diagnose or recommend medicine or doses. Please ask a qualified clinician."
        else->"Your local snapshot: $steps manually logged steps, $water ml water, $calories kcal and $food food entries. No wearable source is verified. Ask about a specific record or add one first."
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DiagnosticsDialog(onDismiss: () -> Unit) {
    val context=LocalContext.current
    val scope= rememberCoroutineScope()
    var diagnostic by remember{mutableStateOf(HealthDiagnostic())}
    var loading by remember{mutableStateOf(false)}
    val requested=remember{healthMetrics.map{it.permission}.toSet()+HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND}
    suspend fun inspect() {
        loading=true
        try {
            val sdk=HealthConnectClient.getSdkStatus(context)
            if(sdk!=HealthConnectClient.SDK_AVAILABLE){diagnostic=HealthDiagnostic(available=false,error=if(sdk==HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED)"Health Connect needs installation or an update." else "Health Connect is not available on this device.");loading=false;return}
            val client=HealthConnectClient.getOrCreate(context)
            val granted=client.permissionController.getGrantedPermissions()
            val start=LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant()
            val end=Instant.now()
            val counts=mutableMapOf<String,Int>()
            val origins=mutableMapOf<String,Set<String>>()
            for(metric in healthMetrics){
                if(metric.permission !in granted)continue
                try{
                    val (count,packages)=when(metric.name){
                        "Steps"->client.readRecords(ReadRecordsRequest(StepsRecord::class,TimeRangeFilter.between(start,end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        "Distance"->client.readRecords(ReadRecordsRequest(DistanceRecord::class,TimeRangeFilter.between(start,end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        "Active calories"->client.readRecords(ReadRecordsRequest(ActiveCaloriesBurnedRecord::class,TimeRangeFilter.between(start,end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        "Total calories"->client.readRecords(ReadRecordsRequest(TotalCaloriesBurnedRecord::class,TimeRangeFilter.between(start,end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        "Heart rate"->client.readRecords(ReadRecordsRequest(HeartRateRecord::class,TimeRangeFilter.between(start,end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        "Resting heart rate"->client.readRecords(ReadRecordsRequest(RestingHeartRateRecord::class,TimeRangeFilter.between(start,end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        "Sleep sessions"->client.readRecords(ReadRecordsRequest(SleepSessionRecord::class,TimeRangeFilter.between(start.minus(Duration.ofDays(1)),end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        "Exercise sessions"->client.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class,TimeRangeFilter.between(start,end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        "Oxygen saturation"->client.readRecords(ReadRecordsRequest(OxygenSaturationRecord::class,TimeRangeFilter.between(start.minus(Duration.ofDays(30)),end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        "Weight"->client.readRecords(ReadRecordsRequest(WeightRecord::class,TimeRangeFilter.between(start.minus(Duration.ofDays(30)),end))).records.let{it.size to it.map{record->record.metadata.dataOrigin.packageName}.toSet()}
                        else->0 to emptySet()
                    }
                    counts[metric.name]=count
                    origins[metric.name]=packages
                }catch(_:SecurityException){counts[metric.name]= -1}catch(_:Exception){counts[metric.name]= -1}
            }
            diagnostic=HealthDiagnostic(available=true,granted=granted,counts=counts,origins=origins,lastSync=DateTimeFormatter.ofPattern("HH:mm").withZone(ZoneId.systemDefault()).format(Instant.now()))
        }catch(e:Exception){diagnostic=HealthDiagnostic(error=e.message?:e.javaClass.simpleName)}
        loading=false
    }
    val permissionLauncher=rememberLauncherForActivityResult(PermissionController.createRequestPermissionResultContract()){granted->scope.launch{inspect()}}
    LaunchedEffect(Unit){inspect()}
    AlertDialog(
        onDismissRequest=onDismiss,
        containerColor=Surface,
        title={Text("Device & data diagnostics",fontSize=17.sp,color=TextMain,fontWeight=FontWeight.SemiBold)},
        text={
            Column {
                Text("REALME WATCH S2 · REALME LINK",fontSize=9.sp,letterSpacing=1.sp,color=Mint)
                Text("This screen checks Health Connect records only. realme Link is not assumed to export Watch S2 data.",Modifier.padding(top=6.dp,bottom=10.dp),fontSize=10.sp,lineHeight=15.sp,color=TextMuted)
                if(loading)Row(verticalAlignment=Alignment.CenterVertically){CircularProgressIndicator(Modifier.size(17.dp),color=Green,strokeWidth=2.dp);Text(" Checking Health Connect…",fontSize=10.sp,color=TextMuted)}
                diagnostic.error?.let{Text(it,fontSize=10.sp,color=Amber,modifier=Modifier.padding(vertical=7.dp))}
                healthMetrics.forEach{metric->
                    val status=when{!diagnostic.available&&diagnostic.error!=null->"Unavailable";metric.permission !in diagnostic.granted->"Permission required";(diagnostic.counts[metric.name]?:0)>0->"Records found: ${diagnostic.counts[metric.name]}";diagnostic.counts[metric.name]==-1->"Read failed";else->"No records in tested range"}
                    Column(Modifier.fillMaxWidth().padding(vertical=4.dp)) {
                        Row(horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically,modifier=Modifier.fillMaxWidth()) {
                            Text(metric.name,fontSize=10.sp,color=TextMain)
                            Text(status,fontSize=9.sp,color=if(status.startsWith("Records"))Mint else if(status=="No records in tested range")Amber else TextMuted)
                        }
                        diagnostic.origins[metric.name]?.takeIf{it.isNotEmpty()}?.let{packages->
                            Text("Source package: ${packages.joinToString()}",fontSize=8.sp,color=TextMuted,modifier=Modifier.padding(top=2.dp))
                        }
                    }
                }
                Spacer(Modifier.height(8.dp))
                Text("Last diagnostic: ${diagnostic.lastSync?: "—"} · Data is read locally and not uploaded.",fontSize=9.sp,color=TextMuted)
            }
        },
        confirmButton={
            Button(onClick={permissionLauncher.launch(requested)},colors=ButtonDefaults.buttonColors(containerColor=Green,contentColor=Ink)){Text("Review permissions",fontSize=10.sp)}
        },
        dismissButton={OutlinedButton(onClick={onDismiss}){Text("Done",fontSize=10.sp)}},
    )
}
