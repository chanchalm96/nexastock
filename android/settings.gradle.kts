pluginManagement {
    repositories {
        google()
        // Maven Central-এর Google-চালানো মিরর (মূল সার্ভার মাঝে মাঝে বেশি অনুরোধে আটকায়)
        maven("https://maven-central.storage-download.googleapis.com/maven2/")
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        maven("https://maven-central.storage-download.googleapis.com/maven2/")
        mavenCentral()
    }
}
rootProject.name = "NexaStock"
include(":app", ":core")
