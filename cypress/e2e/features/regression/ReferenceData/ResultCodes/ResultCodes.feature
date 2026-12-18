@ARCPOC-2006
Feature: Result codes

    @regression @referenceData @resultcodes @ARCPOC-2020
    Scenario Outline: Verify Result Code search functionality
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Clicks On The Link Using Exact Text Match "Result codes"
        Then User Sees Title of Page Contains "Result codes"
        And User Verify The Page Path Matches "^/reference-data/result-codes$"
        And User Sees Page Heading "Result codes"
        And User Should See The Textbox "Code"
        And User Should See The Textbox "Title"
        And User Should See The Date Field "Active on"
        And User Verifies The Date field "Active on" Has Value "today"
        # Verify that clearing Active on triggers required date validation.
        When User Clears The Date Field "Active on"
        And User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem" Containing "Enter day, month and year"
        # Verify validation for overlength Code and Title and an invalid Active on date.
        Then User Enters "<ExceedingLengthCode>" Into The "Code" Textbox
        Then User Enters "<MaxLengthTitle>X" Into The "Title" Textbox
        When User Set Date Field "Active on" To "<InvalidDate>"
        And User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem Code must be 10 characters or fewer Title must be 500 characters or fewer Enter a valid date"
        # Verify that unmatched search criteria return no result codes.
        When User Clicks On The "Clear search" Button
        Then User Enters "<UnmatchedCode>" Into The "Code" Textbox
        And User Highlights And Replaces The Text In Text Input "Title" With "<MaxLengthTitle>"
        When User Clicks On The "Search" Button
        Then User See "No result codes found. Try different filters." On The Page
        And User Should Not See The Table "Result codes"
        # Verify that searching by Code returns the matching result code.
        When User Clicks On The "Clear search" Button
        Then User Enters "<Code>" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row In Table "Result codes" With Values:
            | Code   | Title   |
            | <Code> | <Title> |
        When User Clicks On The "Clear search" Button
        # Verify that searching by Code, Title and Active on returns the matching result code.
        Then User Enters "<Code>" Into The "Code" Textbox
        And User Enters "<Title>" Into The "Title" Textbox
        When User Set Date Field "Active on" To "<ValidDate>"
        And User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Result codes" With Values:
            | Code   | Title   |
            | <Code> | <Title> |
        # Verify that clearing the search resets the filters before searching by Title.
        When User Clicks On The "Clear search" Button
        Then User Verifies The Date field "Active on" Has Value "today"
        And User Verifies The "Code" Textbox Is Empty
        And User Verifies The "Title" Textbox Is Empty
        And User Should Not See The Table "Result codes"
        Then User Enters "<Title>" Into The "Title" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Result codes" With Values:
            | Code   | Title   |
            | <Code> | <Title> |
        And User Checks Accessibility Of The Current Page

        Examples:
            | ExceedingLengthCode | MaxLengthTitle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | UnmatchedCode | Code | Title                 | InvalidDate | ValidDate  |
            | 12345678901         | 01234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789 | 1234567890    | APPC | Appeal to Crown Court | 31/02/2025  | 01/01/2025 |

    @regression @referenceData @resultcodes @ARCPOC-2006
    Scenario: Verify Result Code sorting behaviour
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Clicks On The Link Using Exact Text Match "Result codes"
        Then User Sees Title of Page Contains "Result codes"
        And User Verify The Page Path Matches "^/reference-data/result-codes$"
        And User Sees Page Heading "Result codes"
        When User Clicks On The "Search" Button
        Then User Should See The Table "Result codes"
        # Verify the default sort order and that Actions is not sortable.
        And User Should See Table "Result codes" Header "Code" Has Sort Order "ascending"
        And User Should See Table "Result codes" Header "Title" Has Sort Order "none"
        And User Should See Table "Result codes" Header "Actions" Is Not Sortable
        # Verify that descending Code sort and pagination persist after navigating away, and that changing the sort resets pagination.
        When User Clicks On Table Header "Code" In Table "Result codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Result codes" Header "Code" Has Sort Order "descending"
        When User Goes To Next Page
        Then User Should See The Button "Search" Is Enabled
        And User Should See The Element "nav[aria-label='Pagination'] a[aria-label='Page 2'][aria-current='page']"
        And User Should See Table "Result codes" Has Rows
        # Navigate away and return to verify that the sort order and current page are retained.
        Then User Clicks On The Link Using Exact Text Match "Standard applicants"
        And User Clicks On The Link Using Exact Text Match "Result codes"
        Then User Should See Table "Result codes" Header "Code" Has Sort Order "descending"
        And User Should See The Element "nav[aria-label='Pagination'] a[aria-label='Page 2'][aria-current='page']"
        And User Should See Table "Result codes" Has Rows
        # Verify that changing Code sort back to ascending resets pagination.
        When User Clicks On Table Header "Code" In Table "Result codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Result codes" Header "Code" Has Sort Order "ascending"
        When User Is On First Page
        # Verify that Title can be sorted in both directions and clears the Code sort.
        When User Clicks On Table Header "Title" In Table "Result codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Result codes" Header "Title" Has Sort Order "ascending"
        And User Should See Table "Result codes" Header "Code" Has Sort Order "none"
        And User Should See Table "Result codes" Has Rows
        When User Clicks On Table Header "Title" In Table "Result codes"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Result codes" Header "Title" Has Sort Order "descending"
        And User Should See Table "Result codes" Has Rows

    @regression @referenceData @resultcodes @ARCPOC-2016
    Scenario: View a Result Code in read-only mode
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Clicks On The Link Using Exact Text Match "Result codes"
        Then User Sees Title of Page Contains "Result codes"
        And User Verify The Page Path Matches "^/reference-data/result-codes$"
        And User Sees Page Heading "Result codes"
        Then User Enters "APPC" Into The "Code" Textbox
        And User Enters "Appeal to Crown Court" Into The "Title" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Result codes" With Values:
            | Code | Title                 |
            | APPC | Appeal to Crown Court |
        When User Clicks "View" Button In Row Of Table "Result codes" With:
            | Code | Title                 |
            | APPC | Appeal to Crown Court |
        Then User Verify The Page Path Matches "^/reference-data/result-codes/[1-9][0-9]*$"
        And User Sees Page Heading "Result code details"
        And User Should See Summary List Under Heading "Result code" With Values:
            | Key        | Value                                        |
            | Code       | APPC                                         |
            | Title      | Appeal to Crown Court                        |
            | Wording    | Appeal forwarded to {{Name of Crown Court}}. |
            | Start date | 1 Jan 2016                                   |
            | End date   | —                                            |
        And User Checks Accessibility Of The Current Page
        # Verify that returning via the breadcrumb retains the search filters and sort order.
        Then User Clicks On The Breadcrumb Link "Result codes"
        Then User Verifies The "Code" Textbox Has Value "APPC"
        And User Verifies The "Title" Textbox Has Value "Appeal to Crown Court"
        And User Should See Row 1 In Table "Result codes" With Values:
            | Code | Title                 |
            | APPC | Appeal to Crown Court |